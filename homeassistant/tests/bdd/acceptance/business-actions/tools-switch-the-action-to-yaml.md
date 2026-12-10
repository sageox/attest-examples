---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} switches the action editor to YAML"
---

# Business Action: Switch the action editor to YAML

The YAML mode toggle in Tools > Actions.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: tools-switch-the-action-to-yaml
operations:
  - call:
      surface: web
      module: tools
      verb: switchActionToYaml
    assert:
      - expr: '.data.yaml != ""'
        check: the action shows as YAML
```
