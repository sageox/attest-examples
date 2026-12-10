---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see a new backup, made just before the update, in the backup list"
---

# Verification: A backup made before the update

The backup list holds a backup made since the update was started.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: backups-backup-made-before-the-update
operations:
  - call:
      surface: web
      module: backups
      verb: newBackupSince
    assert:
      - expr: '.data.found == true'
        check: a backup was made just before the update
```
