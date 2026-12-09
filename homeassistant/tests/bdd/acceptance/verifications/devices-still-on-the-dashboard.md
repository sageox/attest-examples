---
doc-audience: human
status: validated
aliases:
  verification:
    - "the device \"{device_name}\" should still be on that dashboard after the reload"
---

# Verification: The device stays on the dashboard

Reads the dashboard already showing after the reload: the device's tile is still there, so the change was saved.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: devices-still-on-the-dashboard
operations:
  - call:
      surface: web
      module: devices
      verb: onDashboard
    body:
      device: $DEVICE_NAME
      how: after-reload
    assert:
      - expr: '.data.onDashboard == true'
        check: the reloaded page is that dashboard
      - expr: '.data.shown == true'
        check: the device's tile is still on the dashboard
```
