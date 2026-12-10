---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} puts the automations \"{first}\" and \"{second}\" in a category named \"{category}\""
---

# Business Action: Put two automations in a new category

Editor menu > Assign category on each; the first creates the category (a "/" in the name included), the second picks it.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: automations-list-put-two-in-a-category
operations:
  - call:
      surface: web
      module: automations
      verb: categorizeTwo
    body:
      first: $FIRST
      second: $SECOND
      category: $CATEGORY
    assert:
      - expr: '.data.filed == 2'
        check: both automations are filed under the category
```
