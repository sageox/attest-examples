---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see a power graph for today"
---

# Verification: A power graph for today

The overview's power graph draws the power sensor's readings inside today (the recorder's 5-minute means since the instance started).

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: energy-power-graph-today
operations:
  - call:
      surface: web
      module: energy
      verb: powerGraphToday
    assert:
      - expr: '.data.drawn == true'
        check: the power graph shows readings from today
```
