---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} deletes the backup \"{backup_name}\""
---

# Business Action: Delete a backup

That backup's page, menu > Delete, confirmed.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: backups-delete-a-backup
operations:
  - call:
      surface: web
      module: backups
      verb: delete
    body:
      name: $BACKUP_NAME
    assert:
      - expr: '.data.deleted == true'
        check: Home Assistant deleted it and went back to the list
```
