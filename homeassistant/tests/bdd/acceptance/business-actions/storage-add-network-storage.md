---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} adds the network storage \"{storage_name}\""
---

# Business Action: Add network storage

Storage > Add storage: a Samba share on the NAS, for shared files.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: storage-add-network-storage
operations:
  - call:
      surface: web
      module: storage
      verb: addShare
    body:
      name: $STORAGE_NAME
    assert:
      - expr: '.data.added == true'
        check: Home Assistant connected the network storage
```
