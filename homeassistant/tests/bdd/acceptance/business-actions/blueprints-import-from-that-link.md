---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} imports the blueprint from that link"
---

# Business Action: Import a blueprint from a link

Blueprints > Import blueprint: pastes the link, previews it, and imports it.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: blueprints-import-from-that-link
operations:
  - call:
      surface: web
      module: automations
      verb: importBlueprint
    assert:
      - expr: '.data.imported == true'
        check: the blueprint is in the blueprint list
      - expr: '.data.overrode == false'
        check: it was new, not an override
      - expr: '.data.named == true'
        check: the preview named the blueprint
```
