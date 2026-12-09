---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} chooses the network storage as a place to keep backups"
---

# Business Action: Choose the network storage for backups

Backups > Settings > Locations: turns the network storage on.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: backups-choose-the-network-location
operations:
  - call:
      surface: web
      module: backups
      verb: chooseNetworkLocation
    assert:
      - expr: '.data.chosen == true'
        check: the network storage is a backup location
```
