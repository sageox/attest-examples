---
doc-audience: human
status: validated
aliases:
  verification:
    - "after five minutes Home Assistant should restore the previous port \"{port}\" and restart"
---

# Verification: Unconfirmed settings are reverted

Keeps opening Home Assistant on the previous port, for up to nine minutes, until it answers there again: Home Assistant reverts unconfirmed HTTP settings by itself five minutes after the restart, and restarts.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: network-port-reverted
operations:
  - call:
      surface: web
      module: network
      verb: revertedTo
    body:
      port: $PORT
    assert:
      - expr: '.data.reverted == true'
        check: Home Assistant went back to the previous port by itself
```
