---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} moves one line of the automation's YAML to another place"
---

# Business Action: Move a line of the automation's YAML

Moves the wait line above the light step: one line moved, and the steps now run in a different order.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: automation-editor-move-a-yaml-line
operations:
  - call:
      surface: web
      module: automations
      verb: moveYamlLine
    assert:
      - expr: '.data.moved == true'
        check: the line was moved
```
