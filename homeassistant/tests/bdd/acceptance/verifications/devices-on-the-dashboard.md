---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the device \"{device_name}\" on that dashboard without refreshing the page"
---

# Verification: The device is on the dashboard

Opens the dashboard from the sidebar, with no page refresh, and finds the device's tile on it.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: devices-on-the-dashboard
operations:
  - call:
      surface: web
      module: devices
      verb: onDashboard
    body:
      device: $DEVICE_NAME
      how: from-sidebar
    assert:
      - expr: '.data.onDashboard == true'
        check: the sidebar opened that dashboard
      - expr: '.data.shown == true'
        check: the device's tile is on the dashboard
```
