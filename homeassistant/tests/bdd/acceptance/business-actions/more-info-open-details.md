---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} opens the details of the \"{device}\""
---

# Business Action: Open a device's details

Settings > Entities, search for the device, press its row: the details dialog opens.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: more-info-open-details
operations:
  - call:
      surface: web
      module: more-info
      verb: openDetails
    body:
      device: $DEVICE
    assert:
      - expr: '.data.opened == true'
        check: the device's details opened
```
