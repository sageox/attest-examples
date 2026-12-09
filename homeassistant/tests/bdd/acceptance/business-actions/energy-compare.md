---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} compares it with the week before"
---

# Business Action: Compare with the period before

The date bar's overflow menu > Compare data.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: energy-compare
operations:
  - call:
      surface: web
      module: energy
      verb: compare
    assert:
      - expr: '.data.comparing == true'
        check: the dashboard draws the period before
```
