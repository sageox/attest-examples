---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} starts the timer \"{helper}\""
---

# Business Action: Start a timer

Opens the timer's own dialog and presses Start; a running timer offers Pause.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: helpers-start-a-timer
operations:
  - call:
      surface: web
      module: helpers
      verb: startTimer
    body:
      helper: $HELPER
    assert:
      - expr: '.data.started == true'
        check: the timer is running
```
