---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should have a backup file that is not empty"
---

# Verification: A backup file that is not empty

The browser's download folder holds the file Home Assistant served, and it has content.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: backups-backup-file-not-empty
operations:
  - call:
      surface: web
      module: backups
      verb: downloadedFile
    assert:
      - expr: '.data.downloaded == true'
        check: the backup file was downloaded
      - expr: '.data.notEmpty == true'
        check: the backup file is not empty
```
