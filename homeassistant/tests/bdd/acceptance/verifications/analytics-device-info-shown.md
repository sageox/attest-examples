---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the exact device info that would be shared, for this Home Assistant"
---

# Verification: The device info is what would be sent

Opens the file the browser saved. It is the device database's own payload (a `home-assistant:<n>` version and the integrations' devices), naming the running Home Assistant version.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: analytics-device-info-shown
operations:
  - call:
      surface: web
      module: analytics
      verb: deviceInfoShown
    assert:
      - expr: '.data.payload == true'
        check: the download is the device database payload, not an error page
      - expr: '.data.sameVersion == true'
        check: it describes this Home Assistant, by its version
```
