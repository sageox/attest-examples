---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the new backup stored on this machine"
---

# Verification: The backup is on this machine

The backup's page lists "This system" among its locations, not failed.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: backups-stored-on-this-machine
operations:
  - call:
      surface: web
      module: backups
      verb: storedAt
    body:
      where: local
    assert:
      - expr: '.data.stored == true'
        check: a copy of the backup is on this machine
```
