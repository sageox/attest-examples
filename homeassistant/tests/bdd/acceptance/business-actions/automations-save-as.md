---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} saves the automation as \"{automation_name}\""
---

# Business Action: Save the automation under a name

Presses Save on an automation that has no name yet, types the name Home
Assistant asks for, and saves. The driver appends a short random tag so a
leftover from an earlier run can never satisfy a later check.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: automations-save-as
operations:
  - call:
      surface: web
      module: automations
      verb: saveAs
    body:
      name: $AUTOMATION_NAME
    assert:
      - expr: '.data.saved == true'
        check: Home Assistant saved the automation and opened it under its own address
```
