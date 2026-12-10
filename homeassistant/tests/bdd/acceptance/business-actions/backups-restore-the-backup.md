---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} restores the backup"
---

# Business Action: Restore the backup

The backup's page > Restore (settings and history), confirmed. Home Assistant
stops, puts the backup in place and starts again; the step waits until the
page works again. A restore replaces every account and setting with the
backup's, so only restore a backup made earlier in the same scenario, and tag
the scenario @restart.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: backups-restore-the-backup
operations:
  - call:
      surface: web
      module: backups
      verb: restore
    assert:
      - expr: '.data.started == true'
        check: Home Assistant started the restore
      - expr: '.data.wentAway == true'
        check: Home Assistant stopped to restore
      - expr: '.data.cameBack == true'
        check: Home Assistant came back after the restore
```
