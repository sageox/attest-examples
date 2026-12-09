---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} stops sharing device info with the device database"
---

# Business Action: Stop sharing with the device database

Settings > System > Analytics, the "Device database" card (shown while its Labs preview is on): its switch turned off.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: analytics-stop-device-database
operations:
  - call:
      surface: web
      module: analytics
      verb: stopDeviceDatabase
    assert:
      - expr: '.data.off == true'
        check: the device database switch shows off, so nothing is shared
```
