---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} has imported the blueprint \"{blueprint}\" from a link"
---

# Business Action: Have a blueprint imported from a link

Imports the fixture with that name from this run's own link.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: blueprints-have-imported
operations:
  - call:
      surface: web
      module: automations
      verb: importBlueprint
    body:
      name: $BLUEPRINT
    assert:
      - expr: '.data.imported == true'
        check: the blueprint is in the blueprint list
      - expr: '.data.named == true'
        check: the preview named the blueprint
```
