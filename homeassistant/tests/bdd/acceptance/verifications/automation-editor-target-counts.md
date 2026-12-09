---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see that the action will reach {count} vacuum on the \"{floor}\", with {left_out} room left out"
---

# Verification: What the action will reach

The step's target chip counts what it acts on ("<floor> (1)") and its settings count what is left out ("1 excluded").

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: automation-editor-target-counts
operations:
  - call:
      surface: web
      module: automations
      verb: targetCounts
    body:
      floor: $FLOOR
      count: $COUNT
      left_out: $LEFT_OUT
    assert:
      - expr: '.data.countShown == true'
        check: the chip counts what the action reaches
      - expr: '.data.leftOutShown == true'
        check: the settings count what is left out
```
