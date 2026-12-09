---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} turns off the \"{light}\""
---

# Business Action: Turn off a light now

Opens the light's own dialog and turns it off.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: automations-turn-off-a-light-now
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
        check: the light shows Off
```
