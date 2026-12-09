---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the USB stick in the list of hardware"
---

# Verification: The USB stick is listed

Searching the System hardware list for "usb" shows the stick, by the serial in
its device path.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: hardware-usb-stick-listed
operations:
  - call:
      surface: web
      module: hardware
      verb: usbStickListed
    assert:
      - expr: '.data.listed == true'
        check: the plugged-in USB stick is among the detected hardware
```
