---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} goes back to a wide screen"
---

# Business Action: Back to a wide screen

Shows the page at the size the session opened with again.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: harness-input-wide-screen
operations:
  - call:
      surface: web
      module: harness-input
      verb: wideScreen
    assert:
      - expr: '.data.wide == true'
        check: the page is wider than Home Assistant's narrow layout
```
