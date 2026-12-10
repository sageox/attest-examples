---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} removes the battery sensor \"{device}\" again"
---

# Business Action: Remove the sensor this run made

The Template sensor and its toggle are deleted, each from its own settings.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: maintenance-remove-sensor
operations:
  - call:
      surface: web
      module: maintenance
      verb: removeDevice
    body:
      device: $DEVICE
    assert:
      - expr: '.data.removed == true'
        check: the sensor and its toggle are gone
```
