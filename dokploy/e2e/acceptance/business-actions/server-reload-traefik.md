---
doc-audience: human
status: draft
aliases:
  primary:
    - "{persona} reloads Traefik"
---

# Business Action: Reload Traefik

Web Server → Traefik → Reload. Dokploy restarts the dokploy-traefik container
in the background; whether it did is for the next steps to check.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: server-reload-traefik
operations:
  - call:
      surface: web
      module: server
      verb: reloadTraefik
    assert:
      - expr: '.data.pressed == true'
        check: Reload was pressed
```
