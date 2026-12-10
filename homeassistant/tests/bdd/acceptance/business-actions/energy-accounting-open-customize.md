---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} opens Customize cards in the energy settings"
---

# Business Action: energy-accounting-open-customize

The toolbar button of Settings > Energy.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: energy-accounting-open-customize
operations:
  - call:
      surface: web
      module: energy-accounting
      verb: openCustomize
    assert:
      - expr: '.data.opened == true'
        check: Customize cards opened
```
