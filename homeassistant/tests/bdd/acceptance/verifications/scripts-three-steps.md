---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see all three steps in the visual editor"
---

# Verification: The visual editor shows all three steps

Counts the steps the visual editor shows besides the variable definition, and checks the input and the variable are still there.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: scripts-three-steps
operations:
  - call:
      surface: web
      module: scripts
      verb: stepsShown
    assert:
      - expr: '.data.steps == 3'
        check: the step added in YAML shows beside the two from before
      - expr: '.data.variableKept == true'
        check: the variable is still there
      - expr: '.data.inputKept == true'
        check: the input is still there
```
