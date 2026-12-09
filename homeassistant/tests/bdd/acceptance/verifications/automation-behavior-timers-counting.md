---
doc-audience: human
status: validated
aliases:
  verification:
    - "the timers \"{first}\" and \"{second}\" should be counting down"
---

# Verification: Both timers are counting down

Home Assistant reports both timers active; notes when each will finish.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: automation-behavior-timers-counting
operations:
  - call:
      surface: web
      module: automation-behavior
      verb: timersCounting
    body:
      first: $FIRST
      second: $SECOND
    assert:
      - expr: '.data.counting == true'
        check: both timers are counting down
```
