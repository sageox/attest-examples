---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see Home Assistant reconnecting"
---

# Verification: Told Home Assistant is reconnecting

While Home Assistant was down, the page said "Connection lost. Reconnecting…".

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: system-restart-told-reconnecting
operations:
  - call:
      surface: web
      module: system-restart
      verb: toldReconnecting
    assert:
      - expr: '.data.toldReconnecting == true'
        check: the page told them it was reconnecting
```
