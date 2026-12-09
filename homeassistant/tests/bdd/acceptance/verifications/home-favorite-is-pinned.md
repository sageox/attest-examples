---
doc-audience: human
status: validated
aliases:
  verification:
    - "the \"{entity}\" should be pinned at the top of the Overview, showing its current state"
---

# Verification: The favorite is pinned at the top of the Overview

The Overview shows a Favorites section with the pinned device and its current state.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: home-favorite-is-pinned
operations:
  - call:
      surface: web
      module: overview
      verb: favoritesShown
    body:
      entity: $ENTITY
      current: true
    assert:
      - expr: '.data.pinned == true'
        check: the pinned device is in the Overview's Favorites
      - expr: '.data.showsState == true'
        check: the favorite shows the device's current state
```
