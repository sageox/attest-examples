---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see how long each integration took to start"
---

# Verification: How long each took

Every integration listed shows how many seconds it took.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: repairs-startup-durations
operations:
  - call:
      surface: web
      module: repairs
      verb: startupTimes
    assert:
      - expr: '.data.everyOneTimed == true'
        check: every integration listed shows how long it took to start
```
