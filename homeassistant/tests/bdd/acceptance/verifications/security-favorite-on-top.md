---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the \"{device}\" lock at the top"
---

# Verification: The favorite is on top

The first section of the Security page is Favorites, and it holds the lock's tile.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: security-favorite-on-top
operations:
  - call:
      surface: web
      module: security
      verb: favoriteOnTop
    body:
      device: $DEVICE
    assert:
      - expr: '.data.onTop == true'
        check: the pinned lock sits at the top of the Security page
```
