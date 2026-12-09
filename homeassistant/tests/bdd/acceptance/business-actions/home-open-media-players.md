---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} opens the \"Media players\" summary on the Overview"
---

# Business Action: Open the Media players summary

Presses the Media players summary on the Overview, which opens the Overview's own page of players.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: home-open-media-players
operations:
  - call:
      surface: web
      module: overview
      verb: openMediaPlayers
    assert:
      - expr: '.data.opened == true'
        check: the Media players page opened from its summary
```
