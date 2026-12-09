---
doc-audience: human
status: validated
aliases:
  verification:
    - "the counter \"{counter}\" should go up by {by}, each {seconds} seconds after the one before, and no further"
---

# Verification: The queued runs counted in turn

Home Assistant's own times: each step of the counter the given seconds after the one before (runs taking turns, not overlapping), then no further for one more run's time.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: automation-behavior-counts-in-turn
operations:
  - call:
      surface: web
      module: automation-behavior
      verb: countsInTurn
    body:
      counter: $COUNTER
      by: $BY
      seconds: $SECONDS
    assert:
      - expr: '.data.counted == true'
        check: the counter went up by that much
      - expr: '.data.inTurn == true'
        check: each run started only after the one before had finished
      - expr: '.data.noMore == true'
        check: no further run counted
```
