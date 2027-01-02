/**
 * Profile-level Chrome bridge state: site grants, allow-all, blocklist and the
 * minimal structured audit ring.
 *
 * Uses DSH's storageDomain (global singleton, version 1). When the service is
 * unavailable (for example a non-profile test context) the same shape lives in
 * memory only; every policy decision fails closed before touching this store.
 */

import { createHash } from 'node:crypto';
import { defineDomain } from '@deepseek-ai/dsh-storage-domain';

const AUDIT_LIMIT = 1000;
const AUDIT_RETENTION_MS = 30 * 24 * 60 * 60 * 1000;

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function validateState(value) {
  if (!isObject(value) || value.version !== 1) throw new Error('invalid dsh-chrome state version');
  if (!isObject(value.siteGrants)) throw new Error('invalid siteGrants');
  for (const [origin, grant] of Object.entries(value.siteGrants)) {
    if (typeof origin !== 'string' || !isObject(grant)
      || typeof grant.createdAt !== 'number' || typeof grant.lastUsedAt !== 'number') {
      throw new Error('invalid site grant');
    }
  }
  if (typeof value.allowAllSites !== 'boolean') throw new Error('invalid allowAllSites');
  if (!Array.isArray(value.blockedOrigins) || value.blockedOrigins.some((origin) => typeof origin !== 'string')) {
    throw new Error('invalid blockedOrigins');
  }
  if (!Array.isArray(value.audit)) throw new Error('invalid audit');
  for (const entry of value.audit) {
    if (!isObject(entry) || typeof entry.at !== 'number' || typeof entry.tool !== 'string'
      || typeof entry.actionClass !== 'string' || typeof entry.decision !== 'string') {
      throw new Error('invalid audit entry');
    }
  }
  return value;
}

// storageDomain only needs a schema-shaped validator (`parse` on read,
// `safeParse(null)` in defineDomain). A tiny local validator avoids requiring
// zod in a locally linked Host-only bundle, which would not resolve its own
// node_modules. The stored JSON shape is still validated on every read.
const stateSchema = {
  safeParse(value) {
    try {
      validateState(value);
      return { success: true, data: value };
    } catch (error) {
      return { success: false, error };
    }
  },
  parse(value) {
    return validateState(value);
  },
};

function emptyState() {
  return { version: 1, siteGrants: {}, allowAllSites: false, blockedOrigins: [], audit: [] };
}

function trimAudit(entries, now = Date.now()) {
  const fresh = entries.filter((entry) => now - entry.at <= AUDIT_RETENTION_MS);
  return fresh.length > AUDIT_LIMIT ? fresh.slice(fresh.length - AUDIT_LIMIT) : fresh;
}

export class SiteStore {
  /**
   * @param {import('@deepseek-ai/cordis').Context} ctx
   * @param {{ auditLimit?: number, retentionMs?: number }=} options
   */
  constructor(ctx, options = {}) {
    this.ctx = ctx;
    this.state = emptyState();
    this.tail = Promise.resolve();
    this.storage = null;
    this.auditLimit = options.auditLimit ?? AUDIT_LIMIT;
    this.retentionMs = options.retentionMs ?? AUDIT_RETENTION_MS;
    const profileDir = ctx.get('profileContext')?.dir;
    const suffix = profileDir
      ? createHash('sha256').update(profileDir).digest('hex').slice(0, 16)
      : 'default';
    this.domainSpec = defineDomain({
      name: `dsh_chrome_bridge_${suffix}`,
      version: 1,
      tables: {},
      global: { schema: stateSchema, initial: emptyState() },
    });
    this.ready = this.load();
  }

  async load() {
    try {
      this.storage = this.ctx.get('storageDomain') ?? null;
      if (!this.storage) return;
      const domain = await this.storage.open(this.domainSpec);
      try {
        this.state = domain.global.get();
      } finally {
        await domain.close();
      }
    } catch (error) {
      console.warn('[dsh-chrome] profile state unavailable; using memory only', error);
      this.storage = null;
    }
  }

  enqueue(task) {
    const next = this.tail.then(task, task);
    this.tail = next.then(() => {}, () => {});
    return next;
  }

  async mutate(fn) {
    return this.enqueue(async () => {
      await this.ready;
      if (!this.storage) {
        const next = fn(this.state);
        this.state = next;
        return next;
      }
      const domain = await this.storage.open(this.domainSpec);
      try {
        const current = domain.global.get();
        const next = fn(current);
        await domain.global.set(next);
        this.state = next;
        return next;
      } finally {
        await domain.close();
      }
    });
  }

  async snapshot() {
    await this.ready;
    return this.state;
  }

  /** Synchronous read for the monotonic guard; callers await ready first. */
  blockedSync(origin) {
    return typeof origin === 'string' && this.state.blockedOrigins.includes(origin);
  }

  async grantSite(origin, at = Date.now()) {
    return this.mutate((state) => ({
      ...state,
      siteGrants: {
        ...state.siteGrants,
        [origin]: { createdAt: state.siteGrants[origin]?.createdAt ?? at, lastUsedAt: at },
      },
    }));
  }

  async grantAllSites(at = Date.now()) {
    return this.mutate((state) => ({
      ...state,
      allowAllSites: true,
    }));
  }

  async revokeAllSites() {
    return this.mutate((state) => ({ ...state, allowAllSites: false }));
  }

  async touchGrant(origin, at = Date.now()) {
    const state = this.state;
    if (!state.siteGrants[origin]) return;
    await this.mutate((current) => {
      if (!current.siteGrants[origin]) return current;
      return {
        ...current,
        siteGrants: {
          ...current.siteGrants,
          [origin]: { ...current.siteGrants[origin], lastUsedAt: at },
        },
      };
    });
  }

  async revoke(origin) {
    return this.mutate((state) => {
      const siteGrants = { ...state.siteGrants };
      delete siteGrants[origin];
      return { ...state, siteGrants };
    });
  }

  async block(origin) {
    return this.mutate((state) => {
      const siteGrants = { ...state.siteGrants };
      delete siteGrants[origin];
      const blockedOrigins = state.blockedOrigins.includes(origin)
        ? state.blockedOrigins
        : [...state.blockedOrigins, origin];
      return { ...state, siteGrants, blockedOrigins };
    });
  }

  async unblock(origin) {
    return this.mutate((state) => ({
      ...state,
      blockedOrigins: state.blockedOrigins.filter((entry) => entry !== origin),
    }));
  }

  async clearAudit() {
    return this.mutate((state) => ({ ...state, audit: [] }));
  }

  // A queued authorization may expire before the write. Evaluate its optional
  // guard against the serialized state. The guard itself is never persisted.
  async recordAudit({ shouldRecord, ...entry }) {
    const at = typeof entry.at === 'number' ? entry.at : Date.now();
    const clean = {
      at,
      sessionId: entry.sessionId,
      callId: entry.callId,
      tabId: Number.isInteger(entry.tabId) ? entry.tabId : undefined,
      connectionEpoch: Number.isSafeInteger(entry.connectionEpoch) ? entry.connectionEpoch : undefined,
      connectionLost: entry.connectionLost === true ? true : undefined,
      claimChanged: entry.claimChanged === true ? true : undefined,
      tool: entry.tool,
      origin: entry.origin,
      actionClass: entry.actionClass,
      decision: entry.decision,
      part: entry.part && {step:entry.part.step,index:entry.part.index,kind:entry.part.kind},
      partCount:entry.partCount,
      valueMatched:entry.valueMatched || undefined,
      delivery: entry.delivery && { sent:entry.delivery.sent, acknowledged:entry.delivery.acknowledged, releases:entry.delivery.releases },
      writeAttempted: typeof entry.writeAttempted === 'boolean' ? entry.writeAttempted : undefined,
      reasonCode: entry.reasonCode,
      autoDenied: entry.autoDenied,
      snapshotInvalidated: entry.snapshotInvalidated,
      ...(entry.batch && { batch: { items: entry.batch.items.map(({ status, dispatched }) => ({ status, dispatched })) } }),
    };
    for (const key of Object.keys(clean)) {
      if (clean[key] === undefined) delete clean[key];
    }
    let recorded = false;
    try {
      await this.mutate((state) => {
        if (shouldRecord && !shouldRecord(state)) return state;
        recorded = true;
        const cutoff = Date.now() - this.retentionMs;
        const kept = state.audit.filter((item) => item.at >= cutoff);
        const next = [...kept, clean];
        return { ...state, audit: next.length > this.auditLimit ? next.slice(next.length - this.auditLimit) : next };
      });
      return recorded;
    } catch (error) {
      console.warn('[dsh-chrome] failed to append audit entry', error);
      return false;
    }
  }
}

export { AUDIT_LIMIT, AUDIT_RETENTION_MS };
