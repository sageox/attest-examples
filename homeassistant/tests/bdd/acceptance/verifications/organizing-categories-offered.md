---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the {list} list {expect} the category \"{category}\""
---

# Verification: The categories a list offers

Opens the list, its filters and the Categories section, and reads the categories offered. expect is offers or lacks.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: organizing-categories-offered
operations:
  - call:
      surface: web
      module: organizing
      verb: categoriesOffered
    body:
      list: $LIST
      expect: $EXPECT
      category: $CATEGORY
    assert:
      - expr: '.data.sectionRead == true'
        check: "the Categories section did not show the expected content"
```
