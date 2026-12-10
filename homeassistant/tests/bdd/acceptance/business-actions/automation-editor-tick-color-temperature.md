---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} turns on the optional color temperature setting of the automation's light step"
---

# Business Action: Turn on the color temperature setting of the light step

Opens the "Turn on light" step and ticks its optional "Color temperature" setting, without changing the value it offers.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: automation-editor-tick-color-temperature
operations:
  - call:
      surface: web
      module: automations
      verb: tickOptional
    body:
      step: "Turn on light"
      field: "Color temperature"
    assert:
      - expr: '.data.ticked == true'
        check: the color temperature setting is ticked
```
