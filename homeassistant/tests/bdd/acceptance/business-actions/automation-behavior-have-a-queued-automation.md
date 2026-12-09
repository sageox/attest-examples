---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has an automation named \"{automation}\" that counts a cycle on \"{counter}\" {seconds} seconds after \"{trigger}\" turns on, queued with room for {max} runs"
---

# Business Action: Have a queued automation

A State trigger (to on), a delay, then the counter goes up by one. Queued mode with `max` runs, which counts the run executing and the runs waiting.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: automation-behavior-have-a-queued-automation
operations:
  - call:
      surface: web
      module: automation-behavior
      verb: haveAutomation
    body:
      automation: $AUTOMATION
      shape: "queued-count"
      counter: $COUNTER
      trigger: $TRIGGER
      seconds: $SECONDS
      max: $MAX
    assert:
      - expr: '.data.saved == true'
        check: Home Assistant saved the automation
```
