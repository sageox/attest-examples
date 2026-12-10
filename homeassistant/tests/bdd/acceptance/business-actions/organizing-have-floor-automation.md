---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} has an automation named \"{automation}\" that switches on the lights on the floor \"{floor}\""
---

# Business Action: Save an automation aimed at a floor

Saves a YAML automation whose light.turn_on targets the floor itself.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: organizing-have-floor-automation
operations:
  - call:
      surface: web
      module: organizing
      verb: saveFloorAutomation
    body:
      automation: $AUTOMATION
      floor: $FLOOR
    assert:
      - expr: '.data.saved == true'
        check: "the automation was not saved"
```
