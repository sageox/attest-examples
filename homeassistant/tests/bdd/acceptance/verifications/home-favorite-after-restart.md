---
doc-audience: human
status: validated
aliases:
  verification:
    - "the favorite \"{entity}\" should still be at the top of the Overview after the restart"
---

# Verification: The favorite survives a restart

Once Home Assistant is back, a fresh load of the Overview still shows the favorite.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: home-favorite-after-restart
operations:
  - call:
      surface: web
      module: overview
      verb: favoritesShown
    body:
      entity: $ENTITY
      fresh: true
    assert:
      - expr: '.data.pinned == true'
        check: the favorite survived the restart
```
