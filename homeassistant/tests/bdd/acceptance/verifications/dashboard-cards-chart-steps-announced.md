---
doc-audience: human
status: validated
aliases:
  verification:
    - "each step should announce the time and value of the next point"
---

# Verification: Each step announced a point

Every right arrow announced a point of its own: a time and a value, never the
same words as the step before.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: dashboard-cards-chart-steps-announced
operations:
  - call:
      surface: web
      module: dashboard-cards
      verb: chartStepsAnnounced
    assert:
      - expr: '.data.steps == 3'
        check: every press of the right arrow announced a point
      - expr: '.data.timeAndValue == true'
        check: each announcement says the time and the value
      - expr: '.data.eachNew == true'
        check: each step moved on to the next point
```
