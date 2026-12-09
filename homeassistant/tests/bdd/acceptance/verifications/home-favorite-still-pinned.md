---
doc-audience: human
status: validated
aliases:
  verification:
    - "the favorite \"{entity}\" should still be at the top of the Overview"
---

# Verification: The favorite is still pinned

Reads the Overview as it is drawn now, after the previous step.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: home-favorite-still-pinned
operations:
  - call:
      surface: web
      module: overview
      verb: favoritesShown
    body:
      entity: $ENTITY
    assert:
      - expr: '.data.pinned == true'
        check: the favorite is still pinned
```
