---
doc-audience: human
status: validated
aliases:
  verification:
    - "analytics sharing should still be off after {persona} has looked"
---

# Verification: Nothing is shared after looking

A fresh load of the Analytics page: the four analytics switches and the device database switch are all off.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: analytics-sharing-still-off
operations:
  - call:
      surface: web
      module: analytics
      verb: nothingShared
    assert:
      - expr: '.data.allOff == true'
        check: none of the four analytics switches turned on
      - expr: '.data.deviceDatabaseOff == true'
        check: looking at the device info did not opt in to the device database
```
