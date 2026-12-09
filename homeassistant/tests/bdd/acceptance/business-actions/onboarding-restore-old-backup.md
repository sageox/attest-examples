---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} restores the old home from the uploaded backup"
---

# Business Action: Restore the old home during onboarding

Presses "Restore backup". Home Assistant shows that the restore is in
progress: it stops, puts the backup in place and starts again on its own.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: onboarding-restore-old-backup
operations:
  - call:
      surface: web
      module: onboarding
      verb: restoreOldBackup
    assert:
      - expr: '.data.started == true'
        check: Home Assistant started restoring the backup
```
