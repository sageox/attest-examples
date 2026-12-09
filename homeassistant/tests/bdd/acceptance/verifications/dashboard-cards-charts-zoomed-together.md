---
doc-audience: human
status: validated
aliases:
  verification:
    - "both charts should zoom to the same stretch of time together"
---

# Verification: Both charts zoom together

Reads the part of the time range each chart draws: both narrowed, to the same stretch of time.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: dashboard-cards-charts-zoomed-together
operations:
  - call:
      surface: web
      module: dashboard-cards
      verb: chartsZoomedTogether
    assert:
      - expr: '.data.zoomed == true'
        check: both charts show a shorter stretch of time
      - expr: '.data.together == true'
        check: the charts zoomed to the same stretch of time together
```
