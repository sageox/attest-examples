---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} has an automation named \"{automation}\" that switches off the lights in the area \"{area}\""
---

# Business Action: Save an automation aimed at an area

Saves a YAML automation whose light.turn_off targets the area itself.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: organizing-have-area-automation
operations:
  - call:
      surface: web
      module: organizing
      verb: saveAreaAutomation
    body:
      automation: $AUTOMATION
      area: $AREA
    assert:
      - expr: '.data.saved == true'
        check: "the automation was not saved"
```
