---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should not see the entry for the \"{device}\" in Activity"
---

# Verification: The device's row is left out

No row of this run's about the device is listed, while Activity still lists other rows (an empty list while it reloads proves nothing).

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: logbook-entry-hidden
operations:
  - call:
      surface: web
      module: logbook
      verb: entryHidden
    body:
      device: $DEVICE
    assert:
      - expr: '.data.hidden == true'
        check: the device's change is left out, so the filter drops what it should
```
