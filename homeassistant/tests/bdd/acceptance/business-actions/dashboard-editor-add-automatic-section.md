---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} adds an automatic section for the lights on the \"{floor}\""
---

# Business Action: Add an automatic section

Create section > Automatic section > Entities: lights only, aimed at the floor in the code view, then saves the section.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: dashboard-editor-add-automatic-section
operations:
  - call:
      surface: web
      module: dashboard-editor
      verb: addAutomaticSection
    body:
      floor: $FLOOR
    assert:
      - expr: '.data.saved == true'
        check: the automatic section was saved
```
