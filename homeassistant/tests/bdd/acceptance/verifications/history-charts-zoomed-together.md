---
doc-audience: human
status: validated
aliases:
  verification:
    - "both history charts should zoom in together"
---

# Verification: Both charts zoomed together

Every chart on History shows the same, narrower stretch of the day.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: history-charts-zoomed-together
operations:
  - call:
      surface: web
      module: history
      verb: zoomedTogether
    assert:
      - expr: '.data.zoomedIn == true'
        check: the charts show less than the whole day
      - expr: '.data.together == true'
        check: both charts show the same stretch
```
