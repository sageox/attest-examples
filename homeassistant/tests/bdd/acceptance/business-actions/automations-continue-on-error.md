---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} lets the thermostat step continue on error"
---

# Business Action: Let the thermostat step continue on error

Reopens the automation and turns on "Continue on error" in the thermostat step's menu (the editor option added in 2026.3). The step then shows an icon saying the next action still runs.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: automations-continue-on-error
operations:
  - call:
      surface: web
      module: automations
      verb: continueOnError
    body:
      step: "Set thermostat target temperature"
    assert:
      - expr: '.data.marked == true'
        check: the step shows it will continue on error
```
