---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has a backup named \"{backup_name}\""
---

# Business Action: Have a backup with a name

A manual backup with that name (plus a per-run tag). On an instance where backups were never set up, Home Assistant first asks the owner to set them up; the step completes that with its Recommended setup (daily, keep 3, encrypted), as the owner would.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: backups-have-a-named-backup
operations:
  - call:
      surface: web
      module: backups
      verb: haveBackupNamed
    body:
      name: $BACKUP_NAME
    assert:
      - expr: '.data.made == true'
        check: the backup appeared in the list
```
