---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the network storage \"{storage_name}\" in the list of storage"
---

# Verification: The network storage is listed

Additional storage lists the share after a fresh load of Storage.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: storage-network-storage-listed
operations:
  - call:
      surface: web
      module: storage
      verb: networkStorageListed
    body:
      name: $STORAGE_NAME
    assert:
      - expr: '.data.listed == true'
        check: the network storage is in the list of storage
```
