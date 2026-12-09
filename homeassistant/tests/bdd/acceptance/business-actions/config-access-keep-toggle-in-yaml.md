---
doc-audience: human
status: draft
aliases:
  primary:
    - "{persona} keeps a toggle helper \"{helper}\" in configuration.yaml"
---

# Business Action: Keep a toggle helper in configuration.yaml

Writes the fixture's own configuration.yaml with a toggle helper added
(through the Downloader integration: this fixture has no file editor), then
reloads the toggle helpers in Tools > YAML, as a person does after editing
the file. The helper must then be in the helper list.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: config-access-keep-toggle-in-yaml
operations:
  - call:
      surface: web
      module: config-access
      verb: keepToggleInYaml
    body:
      helper: $HELPER
    assert:
      - expr: '.data.placed == true'
        check: configuration.yaml was written with the toggle helper
      - expr: '.data.reloaded == true'
        check: Home Assistant reloaded the toggle helpers
      - expr: '.data.listed == true'
        check: the toggle helper from configuration.yaml is in the helper list
```
