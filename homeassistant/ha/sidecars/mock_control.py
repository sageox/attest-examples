"""The suite's hands on the mock hardware, as a page the test browser opens.

A person changes a device by touching it: unplugs it, holds its button, speaks
to it. Scenarios do the same through this page, published on one host port
per project (scripts/ha.sh HA_PORT_MOCKS), because the session browser can
reach the host's ports but not the compose network the mocks live on.

    GET /zwave/<network>/<action>[/<device>]   POST to the Z-Wave mock (zwave:8080)
    GET /zigbee/<network>/<action>             POST to the Zigbee mock (zigbee:8080)
    GET /voice/<device>/<action>?text=...      POST to the voice device (voice-device:8080)
    GET /ir/<blaster>/<action>?button=...      POST to the IR blaster and its TV (ir-blaster:8080)
    GET /files/<name>?mib=N                    a download: N MiB of random bytes (see below)
    GET /healthz

Every page shows the mock's JSON reply in <pre id="result">, so the driver
reads what happened and the screenshot shows it. GET performs the action on
purpose: the driver navigates, as a person would follow a link.

/files/ is the one thing Home Assistant itself fetches here, as a download
site (http://mock-control:8080/files/...): its Downloader integration saves
the file into the configuration folder, which is how the large-backup
scenario makes a backup bigger than an upload limit without a committed
binary. The bytes are
random, so the backup's compression cannot shrink them, and generated per
request, so nothing large is ever stored.

Runs on the Home Assistant image's own Python (standard library only).
"""

from __future__ import annotations

import html
import json
import os
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.error import HTTPError, URLError
from urllib.parse import parse_qs, quote, unquote, urlsplit
from urllib.request import Request, urlopen

UPSTREAMS = {
    "zwave": "http://zwave:8080",
    "zigbee": "http://zigbee:8080",
    "voice": "http://voice-device:8080",
    "ir": "http://ir-blaster:8080",
}
# Resetting a Z-Wave home restarts its driver and interviews every device;
# speaking waits for the satellite to finish streaming. Both finish well
# inside this.
UPSTREAM_TIMEOUT_S = 90
# Ample for a backup over Home Assistant's 16 MiB upload limit with the file
# in it; a cap so a typo cannot fill the disk.
MAX_FILE_MIB = 64
CHUNK = 1024 * 1024


def forward(kind: str, rest: list[str], query: str) -> tuple[int, dict]:
    base = UPSTREAMS[kind]
    path = "/".join(quote(part, safe="") for part in rest)
    url = f"{base}/{path}" + (f"?{query}" if query else "")
    # Reading what is on a network is a GET upstream; everything else acts.
    reading = bool(rest) and rest[-1] in ("devices", "tv")
    request = Request(url, data=None if reading else b"", method="GET" if reading else "POST")
    try:
        with urlopen(request, timeout=UPSTREAM_TIMEOUT_S) as response:
            return response.status, json.loads(response.read() or b"{}")
    except HTTPError as error:
        try:
            body = json.loads(error.read() or b"{}")
        except ValueError:
            body = {"ok": False, "reason": f"HTTP {error.code}"}
        return error.code, body
    except (URLError, TimeoutError, ValueError) as error:
        return 502, {"ok": False, "reason": f"{kind} mock unreachable: {error}"}


class Handler(BaseHTTPRequestHandler):
    def do_GET(self) -> None:  # noqa: N802 (http.server's naming)
        split = urlsplit(self.path)
        parts = [unquote(part) for part in split.path.split("/") if part]
        if parts == ["healthz"]:
            self.reply(200, {"ok": True})
            return
        if len(parts) == 2 and parts[0] == "files":
            self.send_file(parts[1], parse_qs(split.query).get("mib", ["1"])[0])
            return
        if len(parts) < 2 or parts[0] not in UPSTREAMS:
            self.reply(404, {"ok": False, "reason": f"unknown page {split.path}"})
            return
        status, body = forward(parts[0], parts[1:], split.query)
        self.reply(status, body)

    def send_file(self, name: str, mib: str) -> None:
        if not mib.isdigit() or int(mib) > MAX_FILE_MIB:
            self.reply(400, {"ok": False, "reason": f"mib must be 0 to {MAX_FILE_MIB}, not {mib!r}"})
            return
        size = int(mib) * CHUNK
        self.send_response(200)
        self.send_header("content-type", "application/octet-stream")
        self.send_header("content-disposition", f'attachment; filename="{name}"')
        self.send_header("content-length", str(size))
        self.end_headers()
        for _ in range(int(mib)):
            self.wfile.write(os.urandom(CHUNK))

    def reply(self, status: int, body: dict) -> None:
        title = html.escape(urlsplit(self.path).path)
        page = (
            "<!doctype html><meta charset=utf-8><title>Mock hardware</title>"
            "<style>body{font:16px system-ui;margin:2rem}pre{background:#f4f4f4;padding:1rem}</style>"
            f"<h1>Mock hardware</h1><p>{title}</p>"
            f"<pre id=result data-ok={'true' if body.get('ok') else 'false'}>"
            f"{html.escape(json.dumps(body, indent=2))}</pre>"
        ).encode()
        self.send_response(status)
        self.send_header("content-type", "text/html; charset=utf-8")
        self.send_header("cache-control", "no-store")
        self.send_header("content-length", str(len(page)))
        self.end_headers()
        self.wfile.write(page)

    def log_message(self, format: str, *args: object) -> None:  # noqa: A002
        print(f"mock-control: {format % args}", flush=True)


if __name__ == "__main__":
    ThreadingHTTPServer(("0.0.0.0", 8080), Handler).serve_forever()
