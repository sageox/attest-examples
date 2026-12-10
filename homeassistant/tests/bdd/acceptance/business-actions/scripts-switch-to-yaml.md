---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} switches the script editor to YAML"
---

# Business Action: Switch the script editor to YAML

Editor menu > Edit in YAML.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: scripts-switch-to-yaml
operations:
  - call:
      surface: web
      module: scripts
      verb: switchToYaml
    assert:
      - expr: '.data.yaml == true'
        check: the script shows as YAML
```
