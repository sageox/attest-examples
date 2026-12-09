---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} stops exposing the \"{device}\" to Assist and removes its nicknames"
---

# Business Action: Stop exposing a device and remove its nicknames

Puts the device back the way it was: removes every nickname in its voice
settings, then the remove icon on its row in the Expose list. Passes once the
device is no longer listed as exposed.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: voice-assistants-unexpose
operations:
  - call:
      surface: web
      module: voice-assistants
      verb: unexposeAndForget
    body:
      device: $DEVICE
    assert:
      - expr: '.data.exposed == false'
        check: the device is no longer exposed to Assist
```
