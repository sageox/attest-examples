---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} downloads the backup"
---

# Business Action: Download the backup

The backup's page, menu > Download.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: backups-download-the-backup
operations:
  - call:
      surface: web
      module: backups
      verb: download
    assert:
      - expr: '.data.started == true'
        check: Home Assistant started the download
```
