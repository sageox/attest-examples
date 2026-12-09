---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should not see the history of \"{device}\""
---

# Verification: The device is left out of History

History draws rows, none of them the device's.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: history-leaves-out
operations:
  - call:
      surface: web
      module: history
      verb: leavesOut
    body:
      device: $DEVICE
    assert:
      - expr: '.data.left == true'
        check: the filter leaves the device out
```
