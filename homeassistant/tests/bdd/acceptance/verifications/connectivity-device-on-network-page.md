---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the device \"{device}\" on the page of the network \"{network}\""
---

# Verification: The device is among the network's devices

The network's own list of devices.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: connectivity-device-on-network-page
operations:
  - call:
      surface: web
      module: connectivity
      verb: onNetworkPage
    body:
      network: $NETWORK
      device: $DEVICE
    assert:
      - expr: '.data.listed == true'
        check: the device is listed among the network's devices
```
