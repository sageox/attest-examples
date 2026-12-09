---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} files the script \"{script}\" under a new Scripts category with the same name \"{category}\""
---

# Business Action: File a script under a same-named category

Opens the saved script, Assign category from its editor menu, adding a category named like the Automations one.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: organizing-have-categorized-script
operations:
  - call:
      surface: web
      module: organizing
      verb: scriptInSameCategory
    body:
      script: $SCRIPT
      category: $CATEGORY
    assert:
      - expr: '.data.filed == true'
        check: "the category was not assigned"
```
