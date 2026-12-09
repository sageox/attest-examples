---
doc-audience: human
status: validated
aliases:
  verification:
    - "the timer \"{timer}\" should have run out while Home Assistant was restarting, without the automation \"{finisher}\" running after \"{starter}\" started it"
---

# Verification: A timer ran out during the restart and fired nothing

From Home Assistant's own records: the timer is idle; the shutdown automation started it (its last start, restored with it) and its duration ended before the "Timer finished" automation was set up again at startup; and that automation never ran.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: automation-behavior-timer-ran-out-while-down
operations:
  - call:
      surface: web
      module: automation-behavior
      verb: ranOutWhileDown
    body:
      timer: $TIMER
      starter: $STARTER
      finisher: $FINISHER
    assert:
      - expr: '.data.startedAtShutdown == true'
        check: the timer was started as Home Assistant shut down
      - expr: '.data.ranOutBeforeBack == true'
        check: the timer ran out before Home Assistant was back
      - expr: '.data.idle == true'
        check: the timer is idle after the restart
      - expr: '.data.finisherNeverRan == true'
        check: the "Timer finished" automation never ran
```
