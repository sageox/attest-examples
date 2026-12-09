---
doc-audience: human
status: validated
aliases:
  verification:
    - "the \"{helper}\" should turn {state} {seconds} seconds after \"{trigger}\" last switched on"
---

# Verification: It changed on the schedule of the latest start

Waits for the change, then compares Home Assistant's own times: the change must land the given seconds (−0.25 s to +1.5 s) after the trigger last switched on, and not on the schedule of the switch-on before it.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: automation-behavior-turns-after-last
operations:
  - call:
      surface: web
      module: automation-behavior
      verb: turnsAfter
    body:
      helper: $HELPER
      state: $STATE
      seconds: $SECONDS
      trigger: $TRIGGER
      which: "last"
    assert:
      - expr: '.data.changed == true'
        check: it changed at all
      - expr: '.data.onSchedule == true'
        check: it changed that many seconds after the trigger last switched on
      - expr: '.data.notOnEarlierSchedule == true'
        check: it did not change on the schedule of an earlier start
```
