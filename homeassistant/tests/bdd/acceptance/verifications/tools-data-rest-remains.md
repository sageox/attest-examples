---
doc-audience: human
status: validated
aliases:
  verification:
    - "the rest of the \"{sensor}\" history should still be there"
---

# Verification: The rest of the history is still there

The sensor's readings for the whole of today, previewed again: there are still
readings, and none is the spike.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: tools-data-rest-remains
operations:
  - call:
      surface: web
      module: tools-data
      verb: restRemains
    body:
      sensor: $SENSOR
    assert:
      - expr: '.data.hasReadings == true'
        check: the rest of the history is still there
      - expr: '.data.spike == false'
        check: the bad reading is gone
```
