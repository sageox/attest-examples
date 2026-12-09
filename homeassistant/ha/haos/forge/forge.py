"""The suite's app forge: a tiny stand-in for an app author's git host.

Home Assistant OS installs apps from repositories it clones over git. A
scenario about adding a repository, or updating an app, needs a repository
nobody else touches and an author who can publish a new version on cue. This
server is both, for the HA OS VM only (scripts/haos.sh starts it):

  GET  /<tag>/example-apps/info/refs?service=git-upload-pack   git smart HTTP
  POST /<tag>/example-apps/git-upload-pack                      (git http-backend)
  GET  /<tag>                    the author's release page for that repository
  POST /<tag>/release            publish the next version (what an author's push does)

Every <tag> is its own repository, created on first use, so concurrent
scenarios never share one. It holds one app, "Example app <tag>". Its image is
Home Assistant's own published base image (ghcr.io/home-assistant/{arch}-base),
whose tags double as the app's versions, so the VM pulls a real, small image
and builds nothing. Shallow clones (Supervisor clones with --depth 1) need
smart HTTP, hence git http-backend rather than static files.

Nothing here touches Home Assistant; it is the outside world HA talks to.
"""

from __future__ import annotations

import html
import os
import re
import subprocess
import tempfile
import threading
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(os.environ.get("FORGE_ROOT", "/srv/forge"))
PORT = int(os.environ.get("FORGE_PORT", "8080"))
# The base image's tags, oldest first: each release moves one step.
VERSIONS = ["3.19", "3.20", "3.21"]
TAG = re.compile(r"^[a-z0-9]{4,32}$")
REPO = "example-apps"
_lock = threading.Lock()


def _git(*args: str, cwd: Path | None = None) -> str:
    return subprocess.run(["git", *args], cwd=cwd, check=True, capture_output=True, text=True).stdout


def _bare(tag: str) -> Path:
    return ROOT / tag / f"{REPO}.git"


def _write_tree(work: Path, tag: str, version: str) -> None:
    (work / "example").mkdir(parents=True, exist_ok=True)
    (work / "repository.yaml").write_text(
        f"name: Example apps {tag}\nmaintainer: Example Org\n", encoding="utf-8"
    )
    (work / "example" / "config.yaml").write_text(
        "\n".join(
            [
                f"name: Example app {tag}",
                f'version: "{version}"',
                "slug: example",
                "description: A small app from the suite's own app forge",
                "arch:",
                "  - aarch64",
                "  - amd64",
                "image: ghcr.io/home-assistant/{arch}-base",
                # s6-overlay must be PID 1 in the base image.
                "init: false",
                "startup: application",
                "boot: manual",
                "options: {}",
                "schema: {}",
                "",
            ]
        ),
        encoding="utf-8",
    )


def _commit(tag: str, version: str, first: bool) -> None:
    bare = _bare(tag)
    with tempfile.TemporaryDirectory() as tmp:
        work = Path(tmp)
        if first:
            _git("init", "--quiet", "--initial-branch=main", cwd=work)
        else:
            _git("clone", "--quiet", str(bare), str(work))
        _write_tree(work, tag, version)
        _git("add", "--all", cwd=work)
        _git(
            "-c", "user.name=Example Org", "-c", "user.email=apps@example.org",
            "commit", "--quiet", "-m", f"Release {version}", cwd=work,
        )
        if first:
            _git("push", "--quiet", str(bare), "main", cwd=work)
        else:
            _git("push", "--quiet", "origin", "main", cwd=work)


def ensure_repo(tag: str) -> None:
    with _lock:
        bare = _bare(tag)
        if bare.exists():
            return
        bare.mkdir(parents=True)
        _git("init", "--quiet", "--bare", "--initial-branch=main", str(bare))
        _commit(tag, VERSIONS[0], first=True)


def current_version(tag: str) -> str:
    text = _git("show", "main:example/config.yaml", cwd=_bare(tag))
    match = re.search(r'^version: "([^"]+)"', text, re.MULTILINE)
    return match.group(1) if match else "unknown"


def release(tag: str) -> str:
    with _lock:
        now = current_version(tag)
        index = VERSIONS.index(now) if now in VERSIONS else len(VERSIONS) - 1
        if index + 1 >= len(VERSIONS):
            return now
        _commit(tag, VERSIONS[index + 1], first=False)
        return VERSIONS[index + 1]


class Handler(BaseHTTPRequestHandler):
    server_version = "AttestAppForge/1"

    def log_message(self, format: str, *args: object) -> None:  # noqa: A002
        print(f"forge: {self.command} {self.path} {format % args}", flush=True)

    def _route(self) -> tuple[str | None, str]:
        path = self.path.split("?", 1)[0]
        parts = path.strip("/").split("/", 1)
        tag = parts[0] if parts and TAG.match(parts[0]) else None
        return tag, ("/" + parts[1]) if len(parts) > 1 else ""

    def _page(self, tag: str, note: str = "") -> None:
        version = current_version(tag)
        body = f"""<!doctype html><html><head><meta charset="utf-8"><title>Example apps {tag}</title></head>
<body><main><h1>Example apps {html.escape(tag)}</h1>
<p>Repository: <code>{html.escape(REPO)}</code></p>
<p id="version">Latest version: <strong>{html.escape(version)}</strong></p>
<p id="note">{html.escape(note)}</p>
<form method="post" action="/{html.escape(tag)}/release"><button type="submit" id="publish">Publish the next version</button></form>
</main></body></html>"""
        data = body.encode()
        self.send_response(HTTPStatus.OK)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def _git_backend(self, tag: str, rest: str) -> None:
        length = int(self.headers.get("Content-Length") or 0)
        body = self.rfile.read(length) if length else b""
        env = {
            "PATH": os.environ["PATH"],
            "GIT_PROJECT_ROOT": str(ROOT / tag),
            "GIT_HTTP_EXPORT_ALL": "1",
            "PATH_INFO": rest,
            "QUERY_STRING": self.path.split("?", 1)[1] if "?" in self.path else "",
            "REQUEST_METHOD": self.command,
            "CONTENT_TYPE": self.headers.get("Content-Type", ""),
            "CONTENT_LENGTH": str(len(body)),
            "REMOTE_ADDR": self.client_address[0],
        }
        if self.headers.get("Git-Protocol"):
            env["GIT_PROTOCOL"] = self.headers["Git-Protocol"]
        result = subprocess.run(["git", "http-backend"], input=body, env=env, capture_output=True, check=False)
        if result.returncode != 0 or not result.stdout:
            # Fail loudly: a silent 200 makes git fall back to the dumb
            # protocol, which cannot shallow-clone, and the cause gets lost.
            print(f"forge: git http-backend failed code={result.returncode} stderr={result.stderr.decode(errors='replace').strip()}", flush=True)
            self.send_error(HTTPStatus.INTERNAL_SERVER_ERROR, "git http-backend failed")
            return
        head, _, payload = result.stdout.partition(b"\r\n\r\n")
        status = HTTPStatus.OK
        headers: list[tuple[str, str]] = []
        for line in head.decode("latin-1").split("\r\n"):
            if not line:
                continue
            key, _, value = line.partition(":")
            if key.lower() == "status":
                status = HTTPStatus(int(value.strip().split()[0]))
            else:
                headers.append((key, value.strip()))
        self.send_response(status)
        for key, value in headers:
            self.send_header(key, value)
        self.send_header("Content-Length", str(len(payload)))
        self.end_headers()
        self.wfile.write(payload)

    def do_GET(self) -> None:  # noqa: N802
        if self.path == "/healthz":
            self.send_response(HTTPStatus.NO_CONTENT)
            self.end_headers()
            return
        tag, rest = self._route()
        if tag is None:
            self.send_error(HTTPStatus.NOT_FOUND)
            return
        ensure_repo(tag)
        if rest.startswith(f"/{REPO}"):
            self._git_backend(tag, f"/{REPO}.git" + rest[len(f"/{REPO}"):].removeprefix(".git"))
        elif rest in ("", "/"):
            self._page(tag)
        else:
            self.send_error(HTTPStatus.NOT_FOUND)

    def do_POST(self) -> None:  # noqa: N802
        tag, rest = self._route()
        if tag is None:
            self.send_error(HTTPStatus.NOT_FOUND)
            return
        ensure_repo(tag)
        if rest.startswith(f"/{REPO}"):
            self._git_backend(tag, f"/{REPO}.git" + rest[len(f"/{REPO}"):].removeprefix(".git"))
        elif rest == "/release":
            length = int(self.headers.get("Content-Length") or 0)
            if length:
                self.rfile.read(length)
            version = release(tag)
            self._page(tag, note=f"Published version {version}")
        else:
            self.send_error(HTTPStatus.NOT_FOUND)


if __name__ == "__main__":
    ROOT.mkdir(parents=True, exist_ok=True)
    ThreadingHTTPServer(("0.0.0.0", PORT), Handler).serve_forever()
