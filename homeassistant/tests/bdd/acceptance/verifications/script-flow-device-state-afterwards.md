---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should find the \"{device}\" {state} afterwards"
---

# Verification: A device is in a state

Home Assistant reports the device in the stated state (on or off).

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: script-flow-device-state-afterwards
operations:
  - call:
      surface: web
      module: script-flow
      verb: deviceIs
    body:
      device: $DEVICE
      state: $STATE
    assert:
      - expr: '.data.matches == true'
        check: "the device is not in the state the scenario expects"
```
