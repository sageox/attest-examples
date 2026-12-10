---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} deletes that backup from Home Assistant, keeping the downloaded file"
---

# Business Action: Delete the backup, keep the file

From the backup's own page, where the download started: its menu > Delete, confirmed. Home Assistant shows the backup list without the backup, and the browser keeps receiving the file meanwhile (no page is loaded, which would cancel a download still arriving).

```yaml runspec=primary
version: 2
source:
  kind: action
  id: backups-delete-keeping-download
operations:
  - call:
      surface: web
      module: backups
      verb: deleteKeepingDownload
    assert:
      - expr: '.data.deleted == true'
        check: Home Assistant deleted the backup and went back to the list
      - expr: '.data.gone == true'
        check: the backup is no longer in the backup list
```
