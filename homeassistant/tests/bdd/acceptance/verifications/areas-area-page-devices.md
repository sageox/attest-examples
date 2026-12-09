---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the device \"{first_device}\" and the device \"{second_device}\" on the page for the area \"{area_name}\""
---

# Verification: The area page lists its devices

The area page names both devices.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: areas-area-page-devices
operations:
  - call:
      surface: web
      module: areas
      verb: areaPageShows
    body:
      first: $FIRST_DEVICE
      second: $SECOND_DEVICE
      area: $AREA_NAME
    assert:
      - expr: '.data.devices == true'
        check: the room shows every device in it
```
