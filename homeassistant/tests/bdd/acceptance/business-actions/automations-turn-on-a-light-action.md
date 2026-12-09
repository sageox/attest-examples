---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} makes it turn on the \"{light}\""
---

# Business Action: Make the automation turn on a light

Adds the "Turn on light" action and points it at the named light.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: automations-turn-on-a-light-action
operations:
  - call:
      surface: web
      module: automations
      verb: addAction
    body:
      search: turn on light
      choice: Turn on light
      target: $LIGHT
      kind: Light
    assert:
      - expr: '.data.added == true'
        check: the automation turns on that light
```
