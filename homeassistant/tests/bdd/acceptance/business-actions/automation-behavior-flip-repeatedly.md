---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} flips \"{helper}\" on and off {times} times in a row"
---

# Business Action: Switch a toggle on and off several times

From the toggle's own dialog, as fast as it takes each press.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: automation-behavior-flip-repeatedly
operations:
  - call:
      surface: web
      module: automation-behavior
      verb: flipRepeatedly
    body:
      helper: $HELPER
      times: $TIMES
    assert:
      - expr: '.data.all == true'
        check: every press switched the toggle on and then off
```
