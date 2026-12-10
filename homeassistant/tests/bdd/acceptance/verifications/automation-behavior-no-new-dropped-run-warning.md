---
doc-audience: human
status: validated
aliases:
  verification:
    - "the logs should show no new warning for the automation \"{automation}\""
---

# Verification: No new warning for a dropped start

Settings > System > Logs still lists the earlier warning exactly as before: a new one would have moved its time and count.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: automation-behavior-no-new-dropped-run-warning
operations:
  - call:
      surface: web
      module: automation-behavior
      verb: droppedRunLogged
    body:
      automation: $AUTOMATION
      compare: "yes"
    assert:
      - expr: '.data.listed == true'
        check: the earlier warning is still listed
      - expr: '.data.unchanged == true'
        check: no new warning was logged for it
```
