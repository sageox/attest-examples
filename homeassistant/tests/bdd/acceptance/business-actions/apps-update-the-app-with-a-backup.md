---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} updates the app \"{app}\", choosing to back up first"
---

# Business Action: Update an app, backing up first

The app's page, Update, with "Keep backup of the last version" on.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: apps-update-the-app-with-a-backup
operations:
  - call:
      surface: web
      module: apps
      verb: updateWithBackup
    body:
      app: $APP
    assert:
      - expr: '.data.backupChosen == true'
        check: the backup before the update was chosen
      - expr: '.data.updated == true'
        check: the app updated
```
