---
doc-audience: human
status: validated
aliases:
  verification:
    - "the sidebar should slide in over the page"
---

# Verification: The sidebar slid in

The drawer is open and the sidebar draws over the page.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: harness-input-sidebar-over-page
operations:
  - call:
      surface: web
      module: harness-input
      verb: sidebarOverPage
    assert:
      - expr: '.data.over == true'
        check: the sidebar opened over the page
```
