// Import the exact approved artwork locally. Do not publish the source sheet.
import { createHash } from 'node:crypto'
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'

const file = process.argv[2]
assert.ok(file, 'Pass the approved Abyss Pulse 2.0 HTML file or its original WebP sheet.')
const input = readFileSync(file)
const sheet = input.toString('ascii', 8, 12) === 'WEBP' ? input
  : Buffer.from(input.toString().match(/id="ap2-sheet"[^>]*href="data:image\/webp;base64,([^"]+)"/)?.[1] ?? '', 'base64')
const revision = createHash('sha1').update(sheet).digest('hex').slice(0, 12)
const name = 'maid-' + revision + '.webp'
const client = readFileSync(new URL('./client.js', import.meta.url), 'utf8')
assert.ok(client.includes('assets/' + name + "'"), 'Wrong artwork revision. The pose masks require the original sheet.')
const out = new URL('./lib/assets/', import.meta.url)
mkdirSync(out, { recursive: true })
const target = new URL(name, out)
try {
  writeFileSync(target, sheet, { flag: 'wx' })
} catch (error) {
  if (error.code !== 'EEXIST') throw error
  assert.ok(readFileSync(target).equals(sheet), 'An unexpected local asset exists. No files changed.')
}
console.log(name, sheet.length)
