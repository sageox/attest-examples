---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} puts the \"{device}\" in the area \"{area}\""
---

# Business Action: Put a device in an area

Opens the device, its settings, picks the area and updates.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: organizing-put-in-area
operations:
  - call:
      surface: web
      module: organizing
      verb: putInArea
    body:
      device: $DEVICE
      area: $AREA
    assert:
      - expr: '.data.moved == true'
        check: "the device page does not show the area"
```
