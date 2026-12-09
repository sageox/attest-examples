---
doc-audience: human
status: validated
aliases:
  verification:
    - "the \"{helper}\" should turn {state} {seconds} seconds after the earlier of the last two times \"{trigger}\" switched on"
---

# Verification: It changed on the schedule of the first of two starts

Waits for the change, then compares Home Assistant's own times: the change must land the given seconds after the earlier of the two switch-ons, with the later one in between (it came mid-run and changed nothing).

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: automation-behavior-turns-after-previous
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
      which: "previous"
    assert:
      - expr: '.data.changed == true'
        check: it changed at all
      - expr: '.data.onSchedule == true'
        check: it changed on the schedule of the first start
      - expr: '.data.laterLandedMidRun == true'
        check: the second start came during the first run, before the change
```
