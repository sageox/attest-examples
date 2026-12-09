---
doc-audience: human
status: draft
aliases:
  primary:
    - "{persona} uploads that backup to the new hardware"
---

# Business Action: Upload to the new hardware

On the new hardware: Backups > Upload backup, the file the browser
downloaded last.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: config-access-upload-to-new-hardware
operations:
  - call:
      surface: web
      module: config-access
      verb: uploadToNewHardware
    assert:
      - expr: '.data.uploaded == true'
        check: "the new hardware took the backup file"
```
