---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} uploads the downloaded backup file of more than \"{mib}\" MB"
---

# Business Action: Upload a backup file over the old size limit

The backup list's menu > Upload backup, the file this browser downloaded (named after the backup with `.tar`), Upload backup. Done when the dialog closes without an error. Replays home-assistant/core#180502 (uploads over 16 MB).

```yaml runspec=primary
version: 2
source:
  kind: action
  id: backups-upload-large-download
operations:
  - call:
      surface: web
      module: backups
      verb: uploadLargeDownload
    body:
      mib: $MIB
    assert:
      - expr: '.data.larger == true'
        check: the backup file is larger than the size the regression could not upload
      - expr: '.data.uploaded == true'
        check: Home Assistant took the large backup file without an error
```
