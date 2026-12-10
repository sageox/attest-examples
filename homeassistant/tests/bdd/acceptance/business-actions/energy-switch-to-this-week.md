---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} switches the Energy dashboard to this week"
---

# Business Action: Switch the Energy dashboard to this week

The period picker's This week.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: energy-switch-to-this-week
operations:
  - call:
      surface: web
      module: energy
      verb: switchPeriod
    body:
      period: this week
    assert:
      - expr: '.data.switched == true'
        check: the dashboard switched to this week
```
