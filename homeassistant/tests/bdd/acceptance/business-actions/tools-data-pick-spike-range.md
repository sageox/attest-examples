---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} picks the five minutes of the spike in \"{sensor}\" to delete in Tools"
---

# Business Action: Pick the spike's five minutes to delete

Tools > Statistics, the sensor's "Delete statistics in a time range": Today,
then the start and end times narrowed to the five minutes the spike was
recorded in, then Select. Nothing is deleted yet.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: tools-data-pick-spike-range
operations:
  - call:
      surface: web
      module: tools-data
      verb: pickSpikeRange
    body:
      sensor: $SENSOR
    assert:
      - expr: '.data.picked == true'
        check: the range is chosen
```
