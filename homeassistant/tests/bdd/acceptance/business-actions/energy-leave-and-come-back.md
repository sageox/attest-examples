---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} leaves the Energy dashboard and comes back"
---

# Business Action: Leave the Energy dashboard and come back

Through the sidebar: Overview, then Energy again.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: energy-leave-and-come-back
operations:
  - call:
      surface: web
      module: energy
      verb: leaveAndComeBack
    assert:
      - expr: '.data.back == true'
        check: the Energy dashboard is back on screen
```
