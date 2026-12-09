---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} reconfigures the device \"{device}\""
---

# Business Action: Change a device's configuration

The device page > Configure: one of the device's own settings, changed and saved.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: connectivity-reconfigure
operations:
  - call:
      surface: web
      module: connectivity
      verb: reconfigure
    body:
      device: $DEVICE
    assert:
      - expr: '.data.saved == true'
        check: the device took the new setting
```
