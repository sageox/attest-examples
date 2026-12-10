---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} adds the device \"{device_name}\" to that dashboard from the device's page"
---

# Business Action: Add a device to a dashboard

From the device's page: Add to… > Add to a dashboard, choose the dashboard the scenario created, then save the device section Home Assistant suggests.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: devices-add-to-a-dashboard
operations:
  - call:
      surface: web
      module: devices
      verb: addToDashboard
    body:
      device: $DEVICE_NAME
    assert:
      - expr: '.data.added == true'
        check: the add dialog saved and closed
      - expr: '.data.toast == true'
        check: Home Assistant confirmed the device was added to that dashboard
```
