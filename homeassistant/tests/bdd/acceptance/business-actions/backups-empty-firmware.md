---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} empties the downloaded firmware file and removes the Downloader again"
---

# Business Action: Empty the firmware file, remove the Downloader

The same download again, empty, over the firmware file, so later backups on this instance stay small; then the Downloader integration deleted, as the fixture starts.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: backups-empty-firmware
operations:
  - call:
      surface: web
      module: backups
      verb: emptyFirmware
    assert:
      - expr: '.data.performed == true'
        check: Home Assistant replaced the firmware file with an empty one
      - expr: '.data.downloaderRemoved == true'
        check: the Downloader integration is gone again
```
