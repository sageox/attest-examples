---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} exposes the \"{device}\" to Assist"
---

# Business Action: Let Assist control a device

Settings > Voice assistants > Expose > Expose entities: search for the device,
tick it, Expose 1 entity. Passes once the device is in the list of exposed
devices. A device an earlier run left exposed already counts.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: voice-assistants-expose
operations:
  - call:
      surface: web
      module: voice-assistants
      verb: expose
    body:
      device: $DEVICE
    assert:
      - expr: '.data.exposed == true'
        check: the device is in the list of devices Assist may control
```
