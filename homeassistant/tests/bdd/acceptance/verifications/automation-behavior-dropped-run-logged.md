---
doc-audience: human
status: validated
aliases:
  verification:
    - "the logs should show that the automation \"{automation}\" could not start another run"
---

# Verification: The dropped start is in the logs

Settings > System > Logs lists "<automation>: Maximum number of runs exceeded". Its text is kept for a later comparison.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: automation-behavior-dropped-run-logged
operations:
  - call:
      surface: web
      module: automation-behavior
      verb: droppedRunLogged
    body:
      automation: $AUTOMATION
    assert:
      - expr: '.data.listed == true'
        check: the logs list the warning for the dropped start
```
