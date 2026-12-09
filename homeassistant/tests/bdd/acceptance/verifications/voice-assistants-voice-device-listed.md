---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the voice device in the list of devices"
---

# Verification: The voice device is in the list of devices

Settings > Devices, searched for the voice device by name.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: voice-assistants-voice-device-listed
operations:
  - call:
      surface: web
      module: connectivity
      verb: deviceListed
    body:
      device: Voice device
    assert:
      - expr: '.data.listed == true'
        check: the voice device appears in the devices list
```
