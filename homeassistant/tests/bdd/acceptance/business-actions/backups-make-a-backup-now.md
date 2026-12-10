---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} makes a backup now"
---

# Business Action: Make a backup now

Backups > Backup now > Manual backup with the default data (settings and history), named with a per-run tag; waits until the list holds it. On an instance where backups were never set up, Home Assistant first asks the owner to set them up; the step completes that with its Recommended setup (daily, keep 3, encrypted), as the owner would.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: backups-make-a-backup-now
operations:
  - call:
      surface: web
      module: backups
      verb: makeBackupNow
    assert:
      - expr: '.data.made == true'
        check: the new backup appeared in the list
```
