---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} keeps a \"{mib}\" MB firmware file that Home Assistant downloaded into its configuration folder"
---

# Business Action: A large file in the configuration folder

Home Assistant's Downloader integration (set up in Settings > Devices & services with the configuration folder, unless it already is) saves a firmware image of that many MiB from the suite's download site into `downloads/`, through Settings > Tools > Actions (`downloader.download_file`). The file is random bytes, so a backup cannot compress it away: the next backup is at least that large. The scenario empties the file and removes the Downloader again before it ends.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: backups-download-firmware
operations:
  - call:
      surface: web
      module: backups
      verb: downloadFirmware
    body:
      mib: $MIB
    assert:
      - expr: '.data.downloader == true'
        check: Home Assistant's Downloader is set up
      - expr: '.data.performed == true'
        check: Home Assistant downloaded the firmware file without an error
```
