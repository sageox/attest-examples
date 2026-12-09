---
doc-audience: human
status: draft
aliases:
  verification:
    - "{persona} should be told the reload failed because they are not an administrator"
---

# Verification: Told the reload failed

Reads the message Home Assistant showed right after the press: a toast,
"Failed to perform the action homeassistant.reload_all. Unauthorized".

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: config-access-told-reload-failed
operations:
  - call:
      surface: web
      module: config-access
      verb: toldReloadFailed
    assert:
      - expr: '.data.failed == true'
        check: Home Assistant said the action failed
      - expr: '.data.namesAction == true'
        check: the message names the reload action
      - expr: '.data.unauthorized == true'
        check: the message says the person is not allowed to
```
