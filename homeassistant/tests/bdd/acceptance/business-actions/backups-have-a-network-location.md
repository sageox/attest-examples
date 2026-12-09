---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has a network storage location for backups"
---

# Business Action: Have a network storage location for backups

Home Assistant OS only: adds a share on the suite's NAS sidecar through
Storage > Add storage, for backups.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: backups-have-a-network-location
operations:
  - call:
      surface: web
      module: backups
      verb: haveNetworkLocation
    assert:
      - expr: '.data.added == true'
        check: Home Assistant connected the network storage for backups
```
