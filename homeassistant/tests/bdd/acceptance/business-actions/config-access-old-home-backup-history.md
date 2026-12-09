---
doc-audience: human
status: draft
aliases:
  primary:
    - "{persona} goes back to the old home, makes a backup named \"{backup_name}\" with its history and downloads it"
---

# Business Action: Back up the old home with history

At the old home again (the same browser): Backup now > Manual backup with
the default data, settings and history; then the backup's page > Download.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: config-access-old-home-backup-history
operations:
  - call:
      surface: web
      module: config-access
      verb: oldHomeBackupWithHistory
    body:
      name: $BACKUP_NAME
    assert:
      - expr: '.data.made == true'
        check: "the backup with history is in the list"
      - expr: '.data.downloaded == true'
        check: "the browser started downloading it"
```
