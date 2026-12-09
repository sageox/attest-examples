---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} has an automation named \"{automation}\" that turns on the \"{first_light}\" asking for a response variable and then turns on the \"{second_light}\""
---

# Business Action: Save an automation that asks a light for a response

Saves a YAML automation whose first light action carries a response_variable, followed by a second light action.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: script-flow-have-response-on-light
operations:
  - call:
      surface: web
      module: script-flow
      verb: saveResponseOnLight
    body:
      automation: $AUTOMATION
      first_light: $FIRST_LIGHT
      second_light: $SECOND_LIGHT
    assert:
      - expr: '.data.saved == true'
        check: "the automation was not saved"
```
