---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} deletes the Automations category \"{category}\""
---

# Business Action: Delete an Automations category

Automations, filters, Categories, the category's menu, Delete.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: organizing-delete-automation-category
operations:
  - call:
      surface: web
      module: organizing
      verb: deleteAutomationCategory
    body:
      category: $CATEGORY
    assert:
      - expr: '.data.deleted == true'
        check: "the category was not deleted"
```
