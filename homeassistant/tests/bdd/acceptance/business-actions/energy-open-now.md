---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} opens the Now view of the Energy dashboard"
---

# Business Action: The Now view

The Energy dashboard's Now view, once its live readings show.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: energy-open-now
operations:
  - call:
      surface: web
      module: energy
      verb: openNow
    assert:
      - expr: '.data.opened == true'
        check: the Now view shows live readings
```
