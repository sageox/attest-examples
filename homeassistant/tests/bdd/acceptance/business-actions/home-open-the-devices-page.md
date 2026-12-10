---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} opens the Devices page of the Overview"
---

# Business Action: Open the Devices page of the Overview

Opens the Overview and its "Devices" tile under the rooms, the page for devices that are in no room.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: home-open-the-devices-page
operations:
  - call:
      surface: web
      module: overview
      verb: openDevicesPage
    assert:
      - expr: '.data.opened == true'
        check: the Devices page of the Overview opened
```
