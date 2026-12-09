"""Serve the corpus's blueprint YAML to the Home Assistant containers by URL.

Blueprint import scenarios paste a link the way a person would, and Home
Assistant fetches it. Serving the files from the corpus keeps that offline and
deterministic: no GitHub, no community forum, no rate limits.

    GET /<name>.yaml                 -> fixtures/blueprints/<name>.yaml
    GET /<name>.<tag>.yaml           -> the same file under a per-run name
    GET /<name>.<tag>.yaml?version=N -> fixtures/blueprints/<name>.v<N>.yaml (N >= 2)
    GET /healthz                     -> 200, for the compose healthcheck

Home Assistant names an imported blueprint after the URL's last path segment
(its generic importer: `<host>/<segment without .yaml>`), so `<tag>` makes the
saved file unique per run on the shared `ready` instance. The query string is
not part of that name: importing `?version=2` of the same link offers to
overwrite the earlier import, the way a person picks up an author's update.

Read-only; only names matching the pattern below are ever opened.
"""

import http.server
import pathlib
import re
import sys
import urllib.parse

ROOT = pathlib.Path('/blueprints')
PORT = 8080
# Lowercase name, an optional per-run tag, .yaml: nothing else can reach the
# file system (no slashes, no dots inside the name, no traversal).
PATH = re.compile(r'^/(?P<name>[a-z0-9][a-z0-9-]*)(?:\.(?P<tag>[A-Za-z0-9-]+))?\.yaml$')


class Handler(http.server.BaseHTTPRequestHandler):
    def do_GET(self) -> None:  # noqa: N802 (http.server's naming)
        url = urllib.parse.urlsplit(self.path)
        if url.path == '/healthz':
            self._send(200, b'ok\n', 'text/plain')
            return
        match = PATH.match(url.path)
        version = urllib.parse.parse_qs(url.query).get('version', ['1'])[0]
        if not match or not version.isdigit() or int(version) < 1:
            self._send(404, b'not a blueprint link: /<name>[.<tag>].yaml[?version=N]\n', 'text/plain')
            return
        stem = match['name'] if int(version) == 1 else f'{match["name"]}.v{int(version)}'
        file = ROOT / f'{stem}.yaml'
        if not file.is_file():
            self._send(404, f'no {stem}.yaml in fixtures/blueprints\n'.encode(), 'text/plain')
            return
        self._send(200, file.read_bytes(), 'text/yaml; charset=utf-8')

    def _send(self, status: int, body: bytes, content_type: str) -> None:
        self.send_response(status)
        self.send_header('Content-Type', content_type)
        self.send_header('Content-Length', str(len(body)))
        # Every fetch reads the file afresh; nothing in between may cache it.
        self.send_header('Cache-Control', 'no-store')
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, format: str, *args: object) -> None:  # noqa: A002 (http.server's signature)
        # One line per request on stdout: `docker compose logs blueprints`.
        sys.stdout.write(f'blueprints: {self.address_string()} {format % args}\n')
        sys.stdout.flush()


if __name__ == '__main__':
    http.server.ThreadingHTTPServer(('0.0.0.0', PORT), Handler).serve_forever()
