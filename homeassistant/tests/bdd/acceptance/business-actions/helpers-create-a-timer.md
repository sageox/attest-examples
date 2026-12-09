---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} creates a timer helper named \"{helper}\" that lasts {seconds} seconds"
---

# Business Action: Create a timer helper

Helpers > Create helper > Timer, named with this run's tag, with its duration in seconds.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: helpers-create-a-timer
operations:
  - call:
      surface: web
      module: helpers
      verb: createTimer
    body:
      helper: $HELPER
      seconds: $SECONDS
    assert:
      - expr: '.data.created == true'
        check: Home Assistant created the timer
```
