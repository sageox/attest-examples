---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} picks a custom range from three days ago to yesterday on the Energy dashboard"
---

# Business Action: Pick a range of days

The period picker: the day three days ago, then yesterday, Select.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: energy-pick-range
operations:
  - call:
      surface: web
      module: energy
      verb: pickRange
    body:
      from: "3"
      to: "1"
    assert:
      - expr: '.data.picked == true'
        check: the dashboard shows the picked days
```
