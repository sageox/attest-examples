---
doc-audience: human
status: validated
aliases:
  verification:
    - "the custom integration \"{name}\" should not be running"
---

# Verification: The custom integration is not running

Its entry on Settings > Integrations reads "Not loaded": safe mode skipped it,
so it did not fail either.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: system-restart-custom-integration-not-running
operations:
  - call:
      surface: web
      module: system-restart
      verb: brokenNotRunning
    body:
      name: $NAME
    assert:
      - expr: '.data.present == true'
        check: the custom integration is still installed
      - expr: '.data.notLoaded == true'
        check: Home Assistant did not load it in safe mode
```
