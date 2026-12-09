---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} duplicates the automation and saves the copy as \"{automation_name}\""
---

# Business Action: Duplicate the automation and save the copy

Editor menu > Duplicate opens an unsaved copy without a name; saving asks for one.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: automations-duplicate-and-save-copy
operations:
  - call:
      surface: web
      module: automations
      verb: duplicate
    assert:
      - expr: '.data.copying == true'
        check: an unsaved copy opened
  - call:
      surface: web
      module: automations
      verb: saveAs
    body:
      name: $AUTOMATION_NAME
    assert:
      - expr: '.data.saved == true'
        check: the copy was saved under its own name and address
```
