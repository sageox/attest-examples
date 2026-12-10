---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} switches the scene editor to YAML"
---

# Business Action: Switch the scene editor to YAML

Editor menu > Edit in YAML.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: scenes-switch-to-yaml
operations:
  - call:
      surface: web
      module: scenes
      verb: switchToYaml
    assert:
      - expr: '.data.yaml == true'
        check: the scene shows as YAML
```
