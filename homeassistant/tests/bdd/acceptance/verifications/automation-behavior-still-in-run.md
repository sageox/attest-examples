---
doc-audience: human
status: validated
aliases:
  verification:
    - "the automation \"{automation}\" should still be in the middle of its run"
---

# Verification: The automation is mid-run

Home Assistant reports a run in progress for the automation (it is waiting in its delay).

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: automation-behavior-still-in-run
operations:
  - call:
      surface: web
      module: automation-behavior
      verb: runInProgress
    body:
      automation: $AUTOMATION
    assert:
      - expr: '.data.running == true'
        check: the automation is still in its run
```
