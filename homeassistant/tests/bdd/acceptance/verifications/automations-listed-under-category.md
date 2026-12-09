---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should find the automation under that category's heading"
---

# Verification: The automation is listed under its category

The list, filtered by the category, counts one automation in its search box and shows the category's heading with the automation below it.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: automations-listed-under-category
operations:
  - call:
      surface: web
      module: automations
      verb: underCategory
    assert:
      - expr: '.data.onlyOneLeft == true'
        check: the category filter leaves exactly one automation, the one filed under it
      - expr: '.data.headingShown == true'
        check: the category has a heading in the list, so something is filed under it
      - expr: '.data.underIt == true'
        check: the automation is listed under its category
```
