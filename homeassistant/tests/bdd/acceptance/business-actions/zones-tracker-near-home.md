---
doc-audience: human
status: validated
aliases:
  primary:
    - "the device tracker \"{tracker_name}\" reports it is \"{distance}\" from home"
---

# Business Action: The phone reports a spot near home

device_tracker.see with GPS coordinates that distance north of the home zone's center, accurate to 5 m.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: zones-tracker-near-home
operations:
  - call:
      surface: web
      module: zones
      verb: trackerNearHome
    body:
      tracker: $TRACKER_NAME
      distance: $DISTANCE
    assert:
      - expr: '.data.reported == true'
        check: Home Assistant accepted the phone's report
```
