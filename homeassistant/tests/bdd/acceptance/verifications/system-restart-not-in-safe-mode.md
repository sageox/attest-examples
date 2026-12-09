---
doc-audience: human
status: validated
aliases:
  verification:
    - "Home Assistant should no longer be running in safe mode"
---

# Verification: No longer in safe mode

The frontend reports Home Assistant running normally.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: system-restart-not-in-safe-mode
operations:
  - call:
      surface: web
      module: system-restart
      verb: notInSafeMode
    assert:
      - expr: '.data.safeMode == false'
        check: Home Assistant runs normally again
```
