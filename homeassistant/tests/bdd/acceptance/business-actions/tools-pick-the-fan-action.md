---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} picks the action that turns on a fan"
---

# Business Action: Pick the action that turns on a fan

Tools > Actions: search the action picker and pick "Fan: Turn on" (`fan.turn_on`).

```yaml runspec=primary
version: 2
source:
  kind: action
  id: tools-pick-the-fan-action
operations:
  - call:
      surface: web
      module: tools
      verb: pickAction
    body:
      action: "fan.turn_on"
    assert:
      - expr: '.data.picked == true'
        check: the action is picked and asks for a target
```
