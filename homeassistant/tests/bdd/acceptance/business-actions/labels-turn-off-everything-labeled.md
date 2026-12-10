---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} turns off everything labeled \"{label_name}\""
---

# Business Action: Turn off everything with a label

One action for the whole label, from Settings > Tools > Actions (YAML): `homeassistant.turn_off` targeting the label.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: labels-turn-off-everything-labeled
operations:
  - call:
      surface: web
      module: labels
      verb: turnOffLabeled
    body:
      label: $LABEL_NAME
    assert:
      - expr: '.data.performed == true'
        check: Home Assistant accepted the action
```
