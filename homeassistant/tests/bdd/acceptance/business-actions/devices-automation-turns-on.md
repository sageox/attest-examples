---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has an automation named \"{automation_name}\" that turns on the \"{light}\""
---

# Business Action: An automation that turns on a light

Saved from YAML in the automation editor: one action, `light.turn_on` on the light's entity ID, as the visual editor saves it. Named with a per-run tag.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: devices-automation-turns-on
operations:
  - call:
      surface: web
      module: devices
      verb: automationTurnsOn
    body:
      name: $AUTOMATION_NAME
      light: $LIGHT
    assert:
      - expr: '.data.saved == true'
        check: the automation was saved
```
