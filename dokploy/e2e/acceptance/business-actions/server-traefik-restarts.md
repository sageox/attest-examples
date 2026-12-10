---
doc-audience: human
status: draft
aliases:
  primary:
    - "Traefik restarts"
---

# Business Action: Traefik restarts

Web Server → Traefik → Reload (`docker restart dokploy-traefik`, in the
background), then the Docker page until dokploy-traefik has been up for less
time than has passed since the press.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: server-traefik-restarts
operations:
  - call:
      surface: web
      module: server
      verb: reloadTraefik
    assert:
      - expr: '.data.pressed == true'
        check: Reload was pressed
  - call:
      surface: web
      module: server
      verb: restartedSince
    body:
      container: dokploy-traefik
    assert:
      - expr: '.data.restarted == true'
        check: Traefik really restarted and came back
```
