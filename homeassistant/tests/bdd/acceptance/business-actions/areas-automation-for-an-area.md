---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has an automation named \"{automation_name}\" that turns on the lights in the area \"{area_name}\""
---

# Business Action: An automation that lights an area

Saved from YAML in the automation editor: one action, `light.turn_on` targeting the area. Named with a per-run tag.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: areas-automation-for-an-area
operations:
  - call:
      surface: web
      module: areas
      verb: automationLightsArea
    body:
      name: $AUTOMATION_NAME
      area: $AREA_NAME
    assert:
      - expr: '.data.saved == true'
        check: the automation was saved
```
