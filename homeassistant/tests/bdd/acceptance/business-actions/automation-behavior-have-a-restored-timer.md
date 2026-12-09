---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has a timer helper named \"{helper}\" that lasts {duration} and comes back after a restart"
---

# Business Action: Have a timer that Home Assistant restores

Settings > Helpers > Create helper > Timer: a per-run name, the duration, and "Restore state and time when Home Assistant starts" ticked.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: automation-behavior-have-a-restored-timer
operations:
  - call:
      surface: web
      module: automation-behavior
      verb: haveTimer
    body:
      helper: $HELPER
      duration: $DURATION
      restore: "yes"
    assert:
      - expr: '.data.created == true'
        check: Home Assistant created the timer
      - expr: '.data.restoreAsAsked == true'
        check: the timer is set to come back after a restart
```
