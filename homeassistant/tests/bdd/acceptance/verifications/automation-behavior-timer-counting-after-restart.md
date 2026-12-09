---
doc-audience: human
status: validated
aliases:
  verification:
    - "the timer \"{timer}\" should still be counting down to the same moment after the restart"
---

# Verification: A restored timer kept counting

Home Assistant reports the timer active with the same finish time it had before the restart (within 1.5 s).

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: automation-behavior-timer-counting-after-restart
operations:
  - call:
      surface: web
      module: automation-behavior
      verb: timerAfterRestart
    body:
      timer: $TIMER
      expect: "counting"
    assert:
      - expr: '.data.matches == true'
        check: the timer came back counting down to the same moment
```
