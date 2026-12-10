---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} keeps the dashboard open without reloading it"
---

# Business Action: dashboard-docs-keep-page-open

Leaves a marker on the page so a later step can prove it was never reloaded.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: dashboard-docs-keep-page-open
operations:
  - call:
      surface: web
      module: dashboard-docs
      verb: markPage
    assert:
      - expr: '.data.marked == true'
        check: the page was marked
```
