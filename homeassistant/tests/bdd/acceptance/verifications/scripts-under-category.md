---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the script \"{script}\" under \"{category}\" in the script list"
---

# Verification: The script is under its category's heading

Searches the grouped list for the script and checks its row sits below the category's heading with no other heading in between.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: scripts-under-category
operations:
  - call:
      surface: web
      module: scripts
      verb: underCategory
    body:
      script: $SCRIPT
      category: $CATEGORY
    assert:
      - expr: '.data.headingShown == true'
        check: the list has a heading for the category
      - expr: '.data.underIt == true'
        check: the script is listed under that heading
```
