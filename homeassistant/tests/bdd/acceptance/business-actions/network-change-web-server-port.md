---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} changes the web server port to \"{port}\" and saves, which restarts Home Assistant"
    - "{persona} changes the web server port to \"{port}\", which nothing outside can reach, and saves"
---

# Business Action: Change the web server port

Settings > System > Network, "HTTP server": the port typed, Save, then "Save and restart". Home Assistant restarts listening on the new port, so the page on the old one loses it.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: network-change-web-server-port
operations:
  - call:
      surface: web
      module: network
      verb: changePort
    body:
      port: $PORT
    assert:
      - expr: '.data.wentAway == true'
        check: saving restarted Home Assistant
```
