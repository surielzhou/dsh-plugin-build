#!/usr/bin/env python3
"""Chrome native messaging host for the DSH Chrome bridge (macOS).

Chrome launches this process via the NativeMessagingHosts manifest and speaks
4-byte little-endian length + UTF-8 JSON frames on stdin/stdout. The host reads
the current socket pointer from ~/.dsh/chrome-bridge/run/current.json, connects
to the DSH Host's Unix domain socket, and forwards frames verbatim in both
directions. It has no business logic and never logs page content.
"""

import json
import os
import socket
import struct
import sys
import threading
from pathlib import Path

MAX_FRAME = 32 * 1024 * 1024  # defensive bound for a single forwarded frame


def read_exact(stream, count):
    chunks = []
    remaining = count
    while remaining > 0:
        chunk = stream.read(remaining)
        if not chunk:
            return None
        chunks.append(chunk)
        remaining -= len(chunk)
    return b"".join(chunks)


def read_frame(stream):
    header = read_exact(stream, 4)
    if header is None:
        return None
    (length,) = struct.unpack("<I", header)
    if length > MAX_FRAME:
        raise ValueError("frame too large")
    if length == 0:
        return b""
    return read_exact(stream, length)


def write_frame(stream, payload):
    stream.write(struct.pack("<I", len(payload)))
    stream.write(payload)
    stream.flush()


def read_origin():
    return sys.argv[1] if len(sys.argv) > 1 else ""


def bridge_home():
    value = os.environ.get("DSH_HOME")
    if value:
        return Path(value).expanduser()
    return Path.home() / ".dsh"


def find_socket_path():
    pointer = bridge_home() / "chrome-bridge" / "run" / "current.json"
    try:
        data = json.loads(pointer.read_text(encoding="utf-8"))
    except Exception as exc:  # missing or unreadable pointer
        raise RuntimeError(f"cannot read bridge pointer {pointer}: {exc}") from exc
    path = data.get("socket")
    if not isinstance(path, str) or not path:
        raise RuntimeError(f"bridge pointer has no socket: {pointer}")
    return path


def main():
    try:
        socket_path = find_socket_path()
        sock = socket.socket(socket.AF_UNIX, socket.SOCK_STREAM)
        sock.settimeout(5)
        sock.connect(socket_path)
        sock.settimeout(None)
    except Exception as exc:
        sys.stderr.write(f"dsh-chrome-host: {exc}\n")
        sys.stderr.flush()
        return 1

    out_lock = threading.Lock()
    out = sys.stdout.buffer

    def socket_reader():
        """Forward DSH -> extension messages from the UDS to Chrome stdout."""
        socket_file = sock.makefile("rb", buffering=0)
        try:
            while True:
                payload = read_frame(socket_file)
                if payload is None:
                    break
                with out_lock:
                    write_frame(out, payload)
        except Exception:
            pass
        finally:
            try:
                socket_file.close()
            except Exception:
                pass
            try:
                sock.shutdown(socket.SHUT_RDWR)
            except Exception:
                pass
            # The bridge went away: end this Chrome-launched native host so the
            # extension's port disconnects and its reconnect alarm can retry.
            try:
                os._exit(0)
            except Exception:
                pass

    reader = threading.Thread(target=socket_reader, daemon=True)
    reader.start()

    stdin = sys.stdin.buffer
    try:
        while True:
            payload = read_frame(stdin)
            if payload is None:
                break
            sock.sendall(struct.pack("<I", len(payload)))
            sock.sendall(payload)
    except (BrokenPipeError, ConnectionResetError, OSError):
        pass
    except Exception as exc:
        sys.stderr.write(f"dsh-chrome-host: stdin/socket error: {exc}\n")
        sys.stderr.flush()
    finally:
        try:
            sock.shutdown(socket.SHUT_RDWR)
        except Exception:
            pass
        try:
            sock.close()
        except Exception:
            pass
    return 0


if __name__ == "__main__":
    sys.exit(main())
