---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} opens yesterday's history of the \"{sensor}\""
---

# Business Action: Open a sensor's history for yesterday

History, for the one sensor with that name, from midnight to midnight
yesterday in the home's time zone: the address History itself writes after
a person picks the sensor and the range.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: common-open-yesterdays-history
operations:
  - call:
      surface: web
      module: fixture
      verb: openYesterdaysHistory
    body:
      sensor: $SENSOR
    assert:
      - expr: '.data.opened == true'
        check: History opened on yesterday for the sensor
```
