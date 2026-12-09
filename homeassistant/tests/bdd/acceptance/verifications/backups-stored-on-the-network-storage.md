---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the new backup stored on the network storage"
---

# Verification: The backup is on the network storage

The backup's page lists the network storage among its locations, not failed.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: backups-stored-on-the-network-storage
operations:
  - call:
      surface: web
      module: backups
      verb: storedAt
    body:
      where: network
    assert:
      - expr: '.data.stored == true'
        check: a copy of the backup is on the network storage
```
