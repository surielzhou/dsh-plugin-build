#!/usr/bin/env python3
"""Install the dsh-chrome native-messaging host manifest for Google Chrome on macOS.

Usage:
  python3 scripts/setup_macos.py            # write the manifest
  python3 scripts/setup_macos.py --dry-run  # print what would be written
  python3 scripts/setup_macos.py --print-id # print the fixed extension id only

This script only writes Chrome's per-user NativeMessagingHosts manifest. It
never modifies the user's Chrome preferences or the DSH profile.
"""

from __future__ import annotations

import argparse
import base64
import hashlib
import json
import os
import sys
from pathlib import Path

HOST_NAME = "com.deepseek.dsh_chrome"


def extension_id_from_manifest(manifest_path: Path) -> str:
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    key = manifest.get("key")
    if not isinstance(key, str) or not key:
        raise SystemExit("extension/manifest.json has no fixed 'key'")
    der = base64.b64decode(key)
    digest = hashlib.sha256(der).hexdigest()[:32]
    return "".join(chr(ord("a") + int(ch, 16)) for ch in digest)


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--dry-run", action="store_true")
    parser.add_argument("--print-id", action="store_true")
    parser.add_argument(
        "--manifest-dir",
        default=str(Path.home() / "Library/Application Support/Google/Chrome/NativeMessagingHosts"),
        help="Chrome NativeMessagingHosts directory (default: per-user Chrome on macOS)",
    )
    args = parser.parse_args()

    plugin_root = Path(__file__).resolve().parent.parent
    extension_manifest = plugin_root / "extension" / "manifest.json"
    host_script = plugin_root / "native-host" / "dsh-chrome-host.py"
    extension_id = extension_id_from_manifest(extension_manifest)

    if args.print_id:
        print(extension_id)
        return 0

    if not host_script.exists():
        raise SystemExit(f"missing host script: {host_script}")
    try:
        host_script.chmod(host_script.stat().st_mode | 0o111)
    except OSError:
        pass

    payload = {
        "name": HOST_NAME,
        "description": "DSH Chrome bridge native messaging host",
        "path": str(host_script),
        "type": "stdio",
        "allowed_origins": [f"chrome-extension://{extension_id}/"],
    }
    target_dir = Path(args.manifest_dir).expanduser()
    target = target_dir / f"{HOST_NAME}.json"
    text = json.dumps(payload, ensure_ascii=False, indent=2) + "\n"

    if args.dry_run:
        print(f"extension id: {extension_id}")
        print(f"manifest path: {target}")
        print(text)
        return 0

    try:
        target_dir.mkdir(parents=True, exist_ok=True)
        target.write_text(text, encoding="utf-8")
    except OSError as exc:
        print(f"Failed to write {target}: {exc}", file=sys.stderr)
        print(
            "If macOS denies access to the Chrome folder, grant Full Disk Access to the terminal/app running this script, or run it from a terminal with access.",
            file=sys.stderr,
        )
        return 1

    print(f"extension id: {extension_id}")
    print(f"native messaging host manifest written: {target}")
    print("Next: Chrome -> chrome://extensions -> Developer mode -> Load unpacked -> select:")
    print(f"  {plugin_root / 'extension'}")
    print("Then configure/enable the dsh-chrome plugin in DSH and open a NEW Session.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
