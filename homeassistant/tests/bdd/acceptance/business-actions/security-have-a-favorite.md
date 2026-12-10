---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has pinned the \"{device}\" lock as a favorite on Security"
---

# Business Action: A favorite pinned on the Security page

Edit security and safety page > Favorites > Add favorite, then Save (skipped when it is already pinned).

```yaml runspec=fast
version: 2
source:
  kind: action
  id: security-have-a-favorite
operations:
  - call:
      surface: web
      module: security
      verb: pinFavorite
    body:
      device: $DEVICE
    assert:
      - expr: '.data.pinned == true'
        check: the lock is pinned as a favorite
```
