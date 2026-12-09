---
doc-audience: human
status: validated
aliases:
  verification:
    - "the timer \"{timer}\" should still be paused with the same time left after the restart"
---

# Verification: A restored timer stayed paused

Home Assistant reports the timer paused with the time it had left before the restart.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: automation-behavior-timer-paused-after-restart
operations:
  - call:
      surface: web
      module: automation-behavior
      verb: timerAfterRestart
    body:
      timer: $TIMER
      expect: "paused"
    assert:
      - expr: '.data.matches == true'
        check: the timer came back paused with the same time left
```
