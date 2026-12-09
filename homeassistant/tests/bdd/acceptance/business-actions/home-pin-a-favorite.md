---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} pins the \"{entity}\" to the top of the Overview"
---

# Business Action: Pin a favorite to the Overview

Edits the Overview, searches for the device among the favorite entities, adds it and saves.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: home-pin-a-favorite
operations:
  - call:
      surface: web
      module: overview
      verb: pinFavorite
    body:
      entity: $ENTITY
    assert:
      - expr: '.data.saved == true'
        check: the Overview editor saved the new favorite
```
