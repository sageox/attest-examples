---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} creates an automation named \"{automation}\" that turns on the \"{light}\" when the timer \"{helper}\" finishes"
---

# Business Action: Create an automation for when a timer finishes

A new automation written in YAML: when this run's timer finishes (its timer.finished event), turn the light on. The trigger names this timer only, so no other scenario can set it off.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: helpers-automation-for-a-timer
operations:
  - call:
      surface: web
      module: helpers
      verb: automationForTimer
    body:
      automation: $AUTOMATION
      light: $LIGHT
      helper: $HELPER
    assert:
      - expr: '.data.saved == true'
        check: Home Assistant saved the automation
```
