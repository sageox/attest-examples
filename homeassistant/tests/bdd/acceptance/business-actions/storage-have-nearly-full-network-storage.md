---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has network storage named \"{storage_name}\" that is {percent} percent full"
---

# Business Action: Have nearly full network storage

Adds the NAS sidecar's nearly full share (a 100 MiB disk kept 90 percent full)
through Add storage, as media storage. Home Assistant allows only letters,
digits and underscores in the name, so "Family NAS" becomes Family_NAS plus a
run tag.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: storage-have-nearly-full-network-storage
operations:
  - call:
      surface: web
      module: storage
      verb: haveNearlyFullNetworkStorage
    body:
      name: $STORAGE_NAME
      percent: $PERCENT
    assert:
      - expr: '.data.added == true'
        check: Home Assistant connected the network storage and listed it
```
