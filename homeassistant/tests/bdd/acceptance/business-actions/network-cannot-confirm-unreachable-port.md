---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} cannot reach Home Assistant on the port \"{port}\" to confirm the new settings"
---

# Business Action: The new port cannot be reached

Tries Home Assistant at the same host on that port: nothing answers, so the new settings cannot be confirmed.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: network-cannot-confirm-unreachable-port
operations:
  - call:
      surface: web
      module: network
      verb: cannotReachPort
    body:
      port: $PORT
    assert:
      - expr: '.data.unreachable == true'
        check: nothing outside the container answers on that port
```
