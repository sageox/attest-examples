---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has no favorites pinned on the Overview yet"
---

# Business Action: No favorites pinned yet

Favorites are kept once per Home Assistant, so a pin left by an earlier run would let the later checks pass without this run saving anything. This removes any existing pins through the Overview's own editor.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: home-clear-overview-favorites
operations:
  - call:
      surface: web
      module: overview
      verb: clearFavorites
    assert:
      - expr: '.data.none == true'
        check: the Overview starts without any favorites
```
