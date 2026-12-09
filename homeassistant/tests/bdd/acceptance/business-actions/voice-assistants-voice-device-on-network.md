---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has a voice device on the network"
---

# Business Action: A voice device is on the network

The home's voice device (a mock Wyoming satellite beside Home Assistant) is on the
network and not yet in Home Assistant: one an earlier run left is removed first.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: voice-assistants-voice-device-on-network
operations:
  - call:
      surface: web
      module: voice-assistants
      verb: voiceDeviceOnNetwork
    assert:
      - expr: '.data.onNetwork == true'
        check: the voice device is on the network
      - expr: '.data.notYetAdded == true'
        check: Home Assistant does not have the voice device yet
```
