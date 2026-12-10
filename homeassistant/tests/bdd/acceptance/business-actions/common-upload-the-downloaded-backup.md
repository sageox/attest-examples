---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} uploads the backup file the browser just downloaded"
---

# Business Action: Upload the backup file the browser downloaded

Settings > System > Backups, the list's menu, Upload backup: the file chosen
is the one this scenario's browser downloaded earlier (an earlier step must
download a backup), named after the backup with `.tar`, as a person's
browser would have saved it. Done when the dialog closes without an error.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: common-upload-the-downloaded-backup
operations:
  - call:
      surface: web
      module: fixture
      verb: uploadDownloadedBackup
    assert:
      - expr: '.data.uploaded == true'
        check: Home Assistant took the backup file the browser had downloaded, without an error
```
