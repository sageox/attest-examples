---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} makes the automation start at sunset"
---

# Business Action: Start the automation at sunset

Adds the "Sunset" trigger, which needs no target.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: automation-editor-start-at-sunset
operations:
  - call:
      surface: web
      module: automations
      verb: addPlainTrigger
    body:
      search: "sunset"
      choice: "Sunset"
    assert:
      - expr: '.data.added == true'
        check: the automation starts at sunset
```
