---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the pasted variable kept at the top of the automation's YAML"
---

# Verification: The pasted variable is kept

The YAML still has the automation-level variables block with porch_brightness.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: automation-editor-variable-kept
operations:
  - call:
      surface: web
      module: automations
      verb: variableKept
    body:
      variable: "porch_brightness"
    assert:
      - expr: '.data.kept == true'
        check: the variable survived the trip through the visual editor
```
