---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} renames the card \"{from}\" to \"{to}\" in the YAML"
---

# Business Action: Rename a card in the YAML

Changes the card's name: line in the dashboard's YAML.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: dashboard-editor-rename-card-in-yaml
operations:
  - call:
      surface: web
      module: dashboard-editor
      verb: renameCardInYaml
    body:
      from: $FROM
      to: $TO
    assert:
      - expr: '.data.renamed == true'
        check: the card was renamed in the YAML
```
