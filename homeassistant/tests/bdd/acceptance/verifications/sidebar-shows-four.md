---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see \"{first}\", \"{second}\", \"{third}\" and \"{fourth}\" in the sidebar"
---

# Verification: Four entries are in the sidebar

After a fresh load, the sidebar lists all four entries.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: sidebar-shows-four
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
      - expr: '.data.allShown == true'
        check: every one of the entries is in the sidebar
```
