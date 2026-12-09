---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the added step in the automation after the reload"
---

# Verification: The added step is still there after the reload

Reads the automation as the reloaded page shows it: one more step than before, the last one turning on the light.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: automation-editor-added-step-kept
operations:
  - call:
      surface: web
      module: automations
      verb: addedStepKept
    body:
      light: "Entrance Color + White Lights"
    assert:
      - expr: '.data.lastIsTheAddedStep == true'
        check: the added step is still the last step
      - expr: '.data.countKept == true'
        check: no step was lost or doubled
```
