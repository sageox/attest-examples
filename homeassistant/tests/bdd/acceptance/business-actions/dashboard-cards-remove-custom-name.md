---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} removes the custom name from the device \"{device}\""
---

# Business Action: Remove the custom name from a device

Opens the device's settings in Settings, empties the name and presses Update, so the device takes back the name its integration gave it.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: dashboard-cards-remove-custom-name
operations:
  - call:
      surface: web
      module: dashboard-cards
      verb: renameDevice
    body:
      device: $DEVICE
      name: ""
    assert:
      - expr: '.data.renamed == true'
        check: the device is back to the name its integration gave it
```
