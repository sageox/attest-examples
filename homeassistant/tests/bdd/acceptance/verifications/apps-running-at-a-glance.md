---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see at a glance which apps are running"
---

# Verification: Which apps are running, at a glance

Every installed app's card shows whether it is running or stopped.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: apps-running-at-a-glance
operations:
  - call:
      surface: web
      module: apps
      verb: statesAtAGlance
    assert:
      - expr: '.data.allShown == true'
        check: every installed app says whether it is running
```
