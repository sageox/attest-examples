---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} takes control of the automation and saves it"
---

# Business Action: Take control of the blueprint automation

Editor menu > Take control turns the blueprint automation into the blueprint's own steps, editable; confirming and saving keeps them.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: automations-take-control
operations:
  - call:
      surface: web
      module: automations
      verb: takeControl
    assert:
      - expr: '.data.editable == true'
        check: the blueprint's steps opened for editing
      - expr: '.data.hadChanges == true'
        check: taking control left changes to save
      - expr: '.data.saved == true'
        check: Home Assistant saved the converted automation
```
