---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has an automation named \"{automation}\" that turns on the \"{marker}\" when the light \"{light}\" is turned on"
---

# Business Action: Have an automation started by "Light turned on"

The purpose-made **Light turned on** trigger (`light.turned_on`).

```yaml runspec=fast
version: 2
source:
  kind: action
  id: automation-behavior-have-a-light-turned-on-automation
operations:
  - call:
      surface: web
      module: automation-behavior
      verb: haveAutomation
    body:
      automation: $AUTOMATION
      shape: "turned-on"
      marker: $MARKER
      light: $LIGHT
    assert:
      - expr: '.data.saved == true'
        check: Home Assistant saved the automation
```
