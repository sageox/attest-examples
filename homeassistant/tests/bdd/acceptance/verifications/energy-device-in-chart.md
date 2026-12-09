---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see \"{device}\" in the devices chart on the Energy dashboard"
---

# Verification: The device is in the devices chart

The Energy dashboard's individual devices chart has the device, counted by the energy sensor Home Assistant made for it ("<device> energy").

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: energy-device-in-chart
operations:
  - call:
      surface: web
      module: energy
      verb: deviceInChart
    body:
      device: $DEVICE
    assert:
      - expr: '.data.inChart == true'
        check: the device is in the chart
```
