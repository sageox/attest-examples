---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has turned on the \"{light}\""
---

# Business Action: Turn on a light

Opens the light's own dialog and turns it on if it is off.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: automations-turn-on-a-light
operations:
  - call:
      surface: web
      module: automations
      verb: setLight
    body:
      light: $LIGHT
      on: "yes"
    assert:
      - expr: '.data.done == true'
        check: the light shows it is on before the scenario goes on
```
