---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should not see \"{first}\" or \"{second}\" in the sidebar"
---

# Verification: Two entries are not in the sidebar

After a fresh load, the sidebar lists neither entry.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: sidebar-hides-two
operations:
  - call:
      surface: web
      module: sidebar
      verb: shows
    body:
      names:
        - $FIRST
        - $SECOND
    assert:
      - expr: '.data.noneShown == true'
        check: neither entry is in the sidebar
```
