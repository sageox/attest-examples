---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should not see \"{first}\", \"{second}\", \"{third}\" or \"{fourth}\" in the sidebar"
---

# Verification: Four entries are not in the sidebar

After a fresh load, the sidebar lists none of the four entries.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: sidebar-hides-four
operations:
  - call:
      surface: web
      module: sidebar
      verb: shows
    body:
      names:
        - $FIRST
        - $SECOND
        - $THIRD
        - $FOURTH
    assert:
      - expr: '.data.noneShown == true'
        check: none of the entries is in the sidebar
```
