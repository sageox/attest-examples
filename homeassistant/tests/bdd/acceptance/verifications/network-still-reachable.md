---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should still be able to reach Home Assistant"
---

# Verification: Home Assistant still answers

Opens the Network settings and waits for the frontend to be connected to a running Home Assistant.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: network-still-reachable
operations:
  - call:
      surface: web
      module: network
      verb: reachable
    assert:
      - expr: '.data.reachable == true'
        check: Home Assistant answers on its usual address
```
