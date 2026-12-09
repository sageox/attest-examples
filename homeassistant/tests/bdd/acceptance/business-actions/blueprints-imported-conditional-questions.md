---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} has imported a blueprint that asks \"Notify someone?\" and, only if the answer is yes, asks \"Who?\""
---

# Business Action: Import a blueprint with a question that depends on another

Imports the "Garage door reminder" fixture from this run's own link (Blueprints > Import blueprint > Preview > Import). Its "Who?" input is only visible while "Notify someone?" is on (blueprint input `visible`, 2026.11).

```yaml runspec=primary
version: 2
source:
  kind: action
  id: blueprints-imported-conditional-questions
operations:
  - call:
      surface: web
      module: automations
      verb: importBlueprint
    body:
      name: 'Garage door reminder'
    assert:
      - expr: '.data.imported == true'
        check: the blueprint is in the blueprint list
      - expr: '.data.named == true'
        check: the preview named the blueprint
```
