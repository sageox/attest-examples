---
doc-audience: human
status: draft
aliases:
  primary:
    - "{persona} restores the backup \"{backup_name}\" from Settings > System > Backups"
---

# Business Action: Restore a backup from Settings > System > Backups

The way back the docs give for recovery mode: Settings > System > Backups,
the manual backups, the backup > Restore Home Assistant (its settings and
history), confirmed. Reached by clicking: in recovery mode a page load of a
Settings address lands on the dashboard instead. Home Assistant goes away
and comes back.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: config-access-restore-by-clicking
operations:
  - call:
      surface: web
      module: config-access
      verb: restoreByClicking
    body:
      name: $BACKUP_NAME
    assert:
      - expr: '.data.opened == true'
        check: "the backup is listed under Settings > System > Backups"
      - expr: '.data.wentAway == true'
        check: "Home Assistant stopped to restore it"
      - expr: '.data.cameBack == true'
        check: "Home Assistant came back after the restore"
```
