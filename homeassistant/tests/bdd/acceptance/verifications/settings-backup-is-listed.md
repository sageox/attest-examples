---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should find the backup listed with its size after a reload, as a manual backup of settings and history"
---

# Verification: The backup is kept

A fresh load of My backups lists the backup; its page says it is a manual backup, shows its size, and contains Home Assistant settings and history.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: settings-backup-is-listed
operations:
  - call:
      surface: web
      module: settings
      verb: backupListed
    assert:
      - expr: '.data.listedAfterReload == true'
        check: the backup is still listed after a reload
      - expr: '.data.type == "Manual"'
        check: it is recorded as the manual backup the owner asked for
      - expr: '.data.sizeShown == true'
        check: its size is shown, so the owner can tell it holds data
      - expr: '.data.hasSettingsAndHistory == true'
        check: it contains the settings and history needed to restore the home
```
