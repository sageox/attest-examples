---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} files the automation under a new category named \"{category}\""
---

# Business Action: File the automation under a new category

Editor menu > Assign category; the picker creates the category on the spot (named with a per-run tag) and the dialog saves the choice.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: automations-file-under-new-category
operations:
  - call:
      surface: web
      module: automations
      verb: fileUnderNewCategory
    body:
      category: $CATEGORY
    assert:
      - expr: '.data.filed == true'
        check: the category was created and chosen
```
