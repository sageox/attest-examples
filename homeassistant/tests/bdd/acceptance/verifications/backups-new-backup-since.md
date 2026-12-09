---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see a new backup in the backup list"
---

# Verification: A new backup is listed

The backup list holds a backup made since the update began.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: backups-new-backup-since
operations:
  - call:
      surface: web
      module: backups
      verb: newBackupSince
    assert:
      - expr: '.data.found == true'
        check: a backup was made before the update
```
