---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} switches the automation editor to YAML"
---

# Business Action: Switch the automation editor to YAML

Editor menu > "Edit in YAML".

```yaml runspec=primary
version: 2
source:
  kind: action
  id: switch-the-automation-editor-to-yaml
operations:
  - call:
      surface: web
      module: automations
      verb: switchToYaml
    assert:
      - expr: '.data.yaml == true'
        check: the YAML editor is showing
```
