---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should not see \"{item}\" in the sidebar"
---

# Verification: An entry is not in the sidebar

After a fresh load, the sidebar does not list the entry.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: sidebar-hides-item
operations:
  - call:
      surface: web
      module: sidebar
      verb: shows
    body:
      names:
        - $ITEM
    assert:
      - expr: '.data.noneShown == true'
        check: the entry is not in the sidebar
```
