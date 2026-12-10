---
doc-audience: human
status: draft
aliases:
  verification:
    - "{persona} should see on the \"Docker\" page that Traefik restarted"
---

# Verification: Traefik restarted

Re-reads the Docker page (filtered to dokploy-traefik) for up to three
minutes.

**Fails when:** dokploy-traefik is not running, or has been up longer than
the time since Reload was pressed: the press restarted nothing.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: server-traefik-restarted
operations:
  - call:
      surface: web
      module: server
      verb: restartedSince
    body:
      container: dokploy-traefik
    assert:
      - expr: '.data.restarted == true'
        check: Traefik's container started after Reload was pressed
```
