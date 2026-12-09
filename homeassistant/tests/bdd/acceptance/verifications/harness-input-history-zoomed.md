---
doc-audience: human
status: validated
aliases:
  verification:
    - "the history chart should show a shorter stretch of time, with a way to reset the zoom"
---

# Verification: The history chart zoomed in

Reads the chart's own zoom bar: its handles cover less than the whole range,
and Reset zoom is offered.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: harness-input-history-zoomed
operations:
  - call:
      surface: web
      module: harness-input
      verb: historyZoomed
    assert:
      - expr: '.data.narrower == true'
        check: the chart shows a shorter stretch of time than before
      - expr: '.data.resetOffered == true'
        check: the person can reset the zoom
```
