---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} has an automation named \"{automation}\" filed under a new Automations category \"{category}\""
---

# Business Action: File an automation under a new category

Saves an automation, then Assign category from its editor menu, adding the category from the picker.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: organizing-have-categorized-automation
operations:
  - call:
      surface: web
      module: organizing
      verb: automationInNewCategory
    body:
      automation: $AUTOMATION
      category: $CATEGORY
    assert:
      - expr: '.data.filed == true'
        check: "the category was not assigned"
```
