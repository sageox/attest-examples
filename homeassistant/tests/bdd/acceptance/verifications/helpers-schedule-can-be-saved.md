---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should be able to save the change to the schedule \"{helper}\""
---

# Verification: A dragged schedule block can be saved

frontend#53392 (broken in 2026.7.4, fixed by frontend#53401 in 2026.8): after a block was dragged, Update stayed greyed out. Checks Update can be pressed, then presses it and waits for the save.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: helpers-schedule-can-be-saved
operations:
  - call:
      surface: web
      module: helpers
      verb: saveSchedule
    assert:
      - expr: '.data.updateEnabled == true'
        check: Update can be pressed after the block was dragged
      - expr: '.data.saved == true'
        check: Home Assistant saved the change
```
