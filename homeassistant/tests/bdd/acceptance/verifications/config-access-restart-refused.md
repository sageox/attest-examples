---
doc-audience: human
status: draft
aliases:
  verification:
    - "{persona} should be told Home Assistant did not restart because the configuration is not valid"
---

# Verification: The restart was refused

The alert the restart brought ("Failed to restart Home Assistant ... cannot
restart because the configuration is not valid"), and Home Assistant never
went down: the home kept running.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: config-access-restart-refused
operations:
  - call:
      surface: web
      module: config-access
      verb: restartRefusedShown
    assert:
      - expr: '.data.failed == true'
        check: "Home Assistant said it did not restart"
      - expr: '.data.notValid == true'
        check: "it said why: the configuration is not valid"
      - expr: '.data.stayedUp == true'
        check: "Home Assistant kept running instead of going down"
```
