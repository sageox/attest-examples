---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} downloads the device info the device database would receive"
---

# Business Action: Download the device info

The download button on the "Device database" card ("Preview device analytics" on 2026.11); passes once the browser started the download.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: analytics-download-device-info
operations:
  - call:
      surface: web
      module: analytics
      verb: downloadDeviceInfo
    assert:
      - expr: '.data.started == true'
        check: Home Assistant handed the browser the device info to save
```
