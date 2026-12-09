---
doc-audience: human
status: validated
aliases:
  fast:
    - "a USB stick is plugged in to the machine running Home Assistant"
---

# Business Action: A USB stick is plugged in

The Home Assistant OS VM boots with a small USB stick attached
(scripts/haos.sh). Records which stick to look for.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: hardware-usb-stick-plugged-in
operations:
  - call:
      surface: web
      module: hardware
      verb: usbStickPluggedIn
    assert:
      - expr: '.data.serial == "ATTEST-USB-STICK"'
        check: the scenario knows which USB stick to look for
```
