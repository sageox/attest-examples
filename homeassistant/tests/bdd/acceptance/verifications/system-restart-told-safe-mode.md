---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should be told Home Assistant is running in safe mode"
---

# Verification: Told Home Assistant is running in safe mode

Home Assistant's own notice after the restart ("Home Assistant is running in
safe mode, custom integrations and community frontend modules are not
available"), and the frontend reports safe mode.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: system-restart-told-safe-mode
operations:
  - call:
      surface: web
      module: system-restart
      verb: toldSafeMode
    assert:
      - expr: '.data.notice == true'
        check: Home Assistant showed its safe mode notice
      - expr: '.data.safeMode == true'
        check: Home Assistant is running in safe mode
```
