---
doc-audience: human
status: draft
aliases:
  primary:
    - "{persona} has a backup named \"{backup_name}\" without its history"
---

# Business Action: A backup without history

Backup now > Manual backup with History switched off (the settings only),
named with a per-run tag.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: config-access-backup-without-history
operations:
  - call:
      surface: web
      module: config-access
      verb: backupWithoutHistory
    body:
      name: $BACKUP_NAME
    assert:
      - expr: '.data.historyOff == true'
        check: "History was switched off for this backup"
      - expr: '.data.made == true'
        check: "the backup is in the list"
```
