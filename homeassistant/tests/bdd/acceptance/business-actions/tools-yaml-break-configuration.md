---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} breaks the YAML configuration"
---

# Business Action: Break the YAML configuration

A typo a person might make in automations.yaml: an unclosed bracket
(fixtures/blueprints/config-automations-hallway-typo.yaml).

```yaml runspec=primary
version: 2
source:
  kind: action
  id: tools-yaml-break-configuration
operations:
  - call:
      surface: web
      module: tools
      verb: breakYaml
    assert:
      - expr: '.data.placed == true'
        check: the typo is in automations.yaml
```
