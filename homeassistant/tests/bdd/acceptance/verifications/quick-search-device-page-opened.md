---
doc-audience: human
status: validated
aliases:
  verification:
    - "that device's page should open"
---

# Verification: That device's page opened

Settings > Devices shows the page of the device picked in quick search, under its name.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: quick-search-device-page-opened
operations:
  - call:
      surface: web
      module: quick-search
      verb: devicePage
    assert:
      - expr: '.data.onDevicePage == true'
        check: a device page is showing
      - expr: '.data.named == true'
        check: it is the page of the device that was picked
```
