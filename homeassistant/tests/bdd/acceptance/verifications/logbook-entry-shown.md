---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the entry for the \"{device}\" in Activity"
---

# Verification: The device's row is listed

This run's row about the device is listed in Activity as it is narrowed down now.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: logbook-entry-shown
operations:
  - call:
      surface: web
      module: logbook
      verb: entryShown
    body:
      device: $DEVICE
    assert:
      - expr: '.data.shown == true'
        check: the device's change is listed, so the filter keeps what it should
```
