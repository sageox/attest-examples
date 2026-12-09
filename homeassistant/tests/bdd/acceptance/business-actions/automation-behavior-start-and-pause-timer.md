---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} starts and then pauses the timer \"{timer}\""
---

# Business Action: Start and pause a timer

From the timer's own dialog: **Start**, then **Pause**. Notes the time it has left.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: automation-behavior-start-and-pause-timer
operations:
  - call:
      surface: web
      module: automation-behavior
      verb: startAndPauseTimer
    body:
      timer: $TIMER
    assert:
      - expr: '.data.paused == true'
        check: Home Assistant reports the timer paused
```
