---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} clears the energy settings again"
---

# Business Action: Clear the energy settings

Every source and device in Settings > Dashboards > Energy (Electricity, Gas, Water) is removed, each with its own delete and a confirmation, so the next scenario on the instance starts from none.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: energy-clear-settings
operations:
  - call:
      surface: web
      module: energy
      verb: clearAll
    assert:
      - expr: '.data.cleared == true'
        check: nothing is left in the energy settings
```
