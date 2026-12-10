---
doc-audience: human
status: validated
aliases:
  verification:
    - "the \"{page}\" page should open"
---

# Verification: The page opens

The browser lands on the named page and the window title names it.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: dashboards-page-opens
operations:
  - call:
      surface: web
      module: dashboards
      verb: onPage
    body:
      page: $PAGE
    assert:
      - expr: '.data.arrived == true'
        check: the shortcut took the owner to the page it promised
      - expr: '.data.titled == true'
        check: the page that opened is the one named on the shortcut
```
