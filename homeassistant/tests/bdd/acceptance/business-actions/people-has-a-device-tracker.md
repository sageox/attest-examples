---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has a device tracker named \"{tracker_name}\" that reports it is home"
---

# Business Action: A phone that reports it is home

The container has no phone, so the tracker is created and placed the way a phone integration reports a location: the `device_tracker.see` action, performed from Settings > Tools > Actions. The name carries a per-run tag.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: people-has-a-device-tracker
operations:
  - call:
      surface: web
      module: people
      verb: hasTracker
    body:
      name: $TRACKER_NAME
      location: home
    assert:
      - expr: '.data.reported == true'
        check: Home Assistant accepted the phone's report
```
