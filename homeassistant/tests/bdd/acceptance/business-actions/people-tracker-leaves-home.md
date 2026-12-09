---
doc-audience: human
status: validated
aliases:
  primary:
    - "the device tracker \"{tracker_name}\" reports it has left home"
---

# Business Action: The phone reports it left home

The phone's next report, made with `device_tracker.see` from Settings > Tools > Actions: it is no longer home.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: people-tracker-leaves-home
operations:
  - call:
      surface: web
      module: people
      verb: trackerReports
    body:
      name: $TRACKER_NAME
      location: away
    assert:
      - expr: '.data.reported == true'
        check: Home Assistant accepted the phone's report
```
