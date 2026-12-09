---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should be able to slide the zoomed range along the day"
---

# Verification: The zoomed stretch slides along the day

Drags the zoom bar's window back along the day: the charts follow together, keeping the same width of time.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: history-slide-zoomed-range
operations:
  - call:
      surface: web
      module: history
      verb: slideWindow
    assert:
      - expr: '.data.slid == true'
        check: the zoomed stretch moved earlier in the day, same width
      - expr: '.data.together == true'
        check: both charts followed
```
