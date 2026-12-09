---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has a timer helper named \"{helper}\" that lasts {duration} and does not come back after a restart"
---

# Business Action: Have a timer that Home Assistant does not restore

Settings > Helpers > Create helper > Timer: a per-run name and the duration; "Restore state and time when Home Assistant starts" left unticked, as the form starts.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: automation-behavior-have-an-unrestored-timer
operations:
  - call:
      surface: web
      module: automation-behavior
      verb: haveTimer
    body:
      helper: $HELPER
      duration: $DURATION
      restore: "no"
    assert:
      - expr: '.data.created == true'
        check: Home Assistant created the timer
      - expr: '.data.restoreAsAsked == true'
        check: the timer is set not to come back after a restart
```
