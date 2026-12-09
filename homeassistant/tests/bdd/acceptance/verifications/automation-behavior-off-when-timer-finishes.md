---
doc-audience: human
status: validated
aliases:
  verification:
    - "the \"{helper}\" should turn off when the timer \"{timer}\" finishes, run by the automation \"{finisher}\""
---

# Verification: The timer finished the job after the restart

Waits for it to turn off, then compares Home Assistant's own times: it turned off at the finish time the timer had before the restart (within 2 s), after the automation was set up again.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: automation-behavior-off-when-timer-finishes
operations:
  - call:
      surface: web
      module: automation-behavior
      verb: offWhenTimerFinishes
    body:
      helper: $HELPER
      timer: $TIMER
      finisher: $FINISHER
    assert:
      - expr: '.data.off == true'
        check: it turned off
      - expr: '.data.onTime == true'
        check: it turned off when the timer finished
      - expr: '.data.afterRestart == true'
        check: it turned off after the restart, so the timer survived it
```
