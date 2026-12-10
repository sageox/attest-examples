---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see a new backup, made before the preview feature turned on, in the backup list"
---

# Verification: A new backup was made before the feature turned on

Home Assistant's last automatic backup (the kind it makes before enabling a
preview feature) is newer than when the feature was turned on, and the list of
automatic backups shows it.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: labs-backup-made
operations:
  - call:
      surface: web
      module: labs
      verb: backupMade
    assert:
      - expr: '.data.newBackup == true'
        check: a backup was made when the preview feature was turned on
      - expr: '.data.listed == true'
        check: the backup list shows it
```
