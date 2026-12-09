---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} switches the dashboard editor to YAML"
---

# Business Action: Switch the dashboard editor to YAML

Dashboard menu > Raw configuration editor, on the dashboard made in this scenario.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: dashboard-editor-switch-to-yaml
operations:
  - call:
      surface: web
      module: dashboard-editor
      verb: openYaml
    assert:
      - expr: '.data.yaml == true'
        check: the whole dashboard opened as YAML
```
