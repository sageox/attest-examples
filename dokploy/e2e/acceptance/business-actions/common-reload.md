---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} reloads the page"
---

# Business Action: Reload the page

```yaml runspec=primary
version: 2
source:
  kind: action
  id: common-reload
operations:
  - call:
      surface: web
      module: ui
      verb: reload
    assert:
      - expr: '.data.reloaded == true'
        check: the page loaded again from the server
```
