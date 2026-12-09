---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} backs up now, naming the backup \"{backup_name}\""
---

# Business Action: Back up now

Settings > System > Backups > Backup now > Manual backup, keeping the default contents and naming the backup. A home that never set up backups is first walked through setup with the recommended settings, which is what Home Assistant offers on the way.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: settings-back-up-now
operations:
  - call:
      surface: web
      module: settings
      verb: backUpNow
    body:
      name: $BACKUP_NAME
    assert:
      - expr: '.data.created == true'
        check: the named backup finished and appears in My backups
```
