---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} chooses the fan \"{fan}\" as the target"
---

# Business Action: Choose the action's target

Add target, search, and pick the fan itself (not its device).

```yaml runspec=primary
version: 2
source:
  kind: action
  id: tools-choose-the-fan-target
operations:
  - call:
      surface: web
      module: tools
      verb: chooseTarget
    body:
      entity: $FAN
      kind: "Fan"
    assert:
      - expr: '.data.chosen == true'
        check: the fan is the action's target
```
