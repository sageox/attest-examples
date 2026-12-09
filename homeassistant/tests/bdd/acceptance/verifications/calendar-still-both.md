---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should still see the events \"{first}\" and \"{second}\""
---

# Verification: Both events are still on screen

The view on screen now draws both events.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: calendar-still-both
operations:
  - call:
      surface: web
      module: calendar
      verb: drawnTogether
    body:
      first: $FIRST
      second: $SECOND
    assert:
      - expr: '.data.together == true'
        check: both events are still on screen
```
