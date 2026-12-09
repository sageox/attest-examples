---
doc-audience: human
status: validated
aliases:
  verification:
    - "the timer \"{timer}\" should be idle after the restart"
---

# Verification: A timer that was not restored is idle

Home Assistant reports the timer idle.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: automation-behavior-timer-idle-after-restart
operations:
  - call:
      surface: web
      module: automation-behavior
      verb: timerAfterRestart
    body:
      timer: $TIMER
      expect: "idle"
    assert:
      - expr: '.data.matches == true'
        check: the timer is idle
```
