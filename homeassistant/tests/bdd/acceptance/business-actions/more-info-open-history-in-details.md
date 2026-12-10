---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} opens the history in the details of the \"{device}\""
---

# Business Action: Open a device's history from its details

Opens the device's details and presses the History button in their header: the history chart and the Activity list.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: more-info-open-history-in-details
operations:
  - call:
      surface: web
      module: more-info
      verb: openHistoryInDetails
    body:
      device: $DEVICE
    assert:
      - expr: '.data.opened == true'
        check: the history in the details opened
```
