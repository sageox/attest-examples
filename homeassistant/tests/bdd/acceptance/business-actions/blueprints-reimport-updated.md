---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} re-imports the blueprint from the same link after its author has updated it"
---

# Business Action: Re-import an updated blueprint

Imports the same link again; the server now serves the author's updated copy, and Home Assistant offers to override the earlier import.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: blueprints-reimport-updated
operations:
  - call:
      surface: web
      module: automations
      verb: importBlueprint
    body:
      version: '2'
    assert:
      - expr: '.data.imported == true'
        check: the blueprint is still listed
      - expr: '.data.overrode == true'
        check: Home Assistant overrode the earlier import
```
