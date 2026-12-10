---
doc-audience: human
status: draft
aliases:
  primary:
    - "Dokploy restarts"
---

# Business Action: Dokploy restarts

Web Server → Server → Reload, which updates Dokploy's own service and so
restarts it. Then the Docker page, re-read until Dokploy's container has been
up for less time than has passed since the press.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: server-dokploy-restarts
operations:
  - call:
      surface: web
      module: server
      verb: restartDokploy
    assert:
      - expr: '.data.pressed == true'
        check: Reload was pressed
  - call:
      surface: web
      module: server
      verb: restartedSince
    body:
      container: "dokploy."
    assert:
      - expr: '.data.restarted == true'
        check: Dokploy really restarted and came back
```
