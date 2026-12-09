---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see its activity rows showing just the state, without repeating the \"{device}\" name"
---

# Verification: Details rows show just the state

In the device's details (its history view), this run's Activity rows start with the state (On, Off) and never repeat the device's name.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: logbook-details-rows-just-state
operations:
  - call:
      surface: web
      module: logbook
      verb: rowsJustState
    body:
      device: $DEVICE
    assert:
      - expr: '.data.justState == true'
        check: each row is the state and its time, without the device's name
```
