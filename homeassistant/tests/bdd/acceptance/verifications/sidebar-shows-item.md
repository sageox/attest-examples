---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see \"{item}\" in the sidebar"
---

# Verification: An entry is in the sidebar

After a fresh load, the sidebar lists the entry by its name.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: sidebar-shows-item
operations:
  - call:
      surface: web
      module: sidebar
      verb: shows
    body:
      names:
        - $ITEM
    assert:
      - expr: '.data.allShown == true'
        check: the entry is in the sidebar
```
