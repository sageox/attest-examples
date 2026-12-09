---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} picks today as the time range of History"
---

# Business Action: Show today in History

The date range's presets > Today.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: history-pick-today
operations:
  - call:
      surface: web
      module: history
      verb: pickToday
    assert:
      - expr: '.data.today == true'
        check: History shows today from midnight
```
