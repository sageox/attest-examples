---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} installs the update, choosing to back up first"
---

# Business Action: Install the update, backing up first

Updates > the update's dialog: "Keep backup of the last version" on, then
Update. Home Assistant OS makes the backup before it installs.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: updates-install-the-update-with-a-backup
operations:
  - call:
      surface: web
      module: updates
      verb: installWithBackup
    assert:
      - expr: '.data.backupChosen == true'
        check: the backup before the update was chosen
      - expr: '.data.updated == true'
        check: the update installed
```
