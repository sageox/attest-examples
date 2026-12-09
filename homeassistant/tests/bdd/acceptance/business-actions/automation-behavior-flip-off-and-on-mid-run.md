---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} flips \"{helper}\" off and on again while the automation \"{automation}\" is still counting down"
---

# Business Action: Start the automation again in the middle of its run

First checks the automation still has a run going (waiting in its delay); then off and on again from the toggle's dialog. The new start must come at least 2 s after the one before, or the two schedules cannot be told apart.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: automation-behavior-flip-off-and-on-mid-run
operations:
  - call:
      surface: web
      module: automation-behavior
      verb: flipOffAndOn
    body:
      helper: $HELPER
      automation: $AUTOMATION
    assert:
      - expr: '.data.wasRunning == true'
        check: the automation was still in its run when the toggle switched again
      - expr: '.data.switched == true'
        check: the toggle switched off and back on
      - expr: '.data.gapLongEnough == true'
        check: the second start came long enough after the first to tell the two schedules apart
```
