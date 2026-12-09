---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} puts the web server port back to \"{port}\""
---

# Business Action: Put the web server port back

The port set back, saved (Home Assistant restarts), then opened on its usual address and the settings confirmed: how the fixture runs.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: network-restore-web-server-port
operations:
  - call:
      surface: web
      module: network
      verb: restorePort
    body:
      port: $PORT
    assert:
      - expr: '.data.restored == true'
        check: Home Assistant runs on its usual address again
      - expr: '.data.confirmed == true'
        check: the port is kept, not reverted later
```
