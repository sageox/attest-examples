---
doc-audience: human
status: validated
aliases:
  primary:
    - "the battery sensor \"{device}\" comes back online"
---

# Business Action: The sensor comes back

Its "online" toggle is switched on from its details: the sensor reports its battery level again.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: maintenance-back-online
operations:
  - call:
      surface: web
      module: maintenance
      verb: backOnline
    body:
      device: $DEVICE
    assert:
      - expr: '.data.online == true'
        check: the toggle went on
      - expr: '.data.available == true'
        check: the sensor is available again
```
