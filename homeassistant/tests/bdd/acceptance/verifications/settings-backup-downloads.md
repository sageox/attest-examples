---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should be able to download the backup as an archive file"
---

# Verification: The backup downloads as an archive

Download on the backup page hands the browser a file. The driver observes the link the page hands over and fetches it once, the same way: it must return a non-empty tar archive, which is what the owner keeps elsewhere and restores from.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: settings-backup-downloads
operations:
  - call:
      surface: web
      module: settings
      verb: backupDownloads
    assert:
      - expr: '.data.status == 200'
        check: the download link works
      - expr: '.data.archive == true'
        check: the file is a real backup archive, not an error page
```
