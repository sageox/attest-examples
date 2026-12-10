---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has turned off the \"{light}\""
---

# Business Action: Turn off a light

Opens the light's own dialog and turns it off if it is on, so a later step can see something turn it back on.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: automations-turn-off-a-light
operations:
  - call:
      surface: web
      module: automations
      verb: setLight
    body:
      light: $LIGHT
      on: "no"
    assert:
      - expr: '.data.done == true'
        check: the light shows Off before the scenario goes on
```
