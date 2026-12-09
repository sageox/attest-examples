---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has a person named \"{person_name}\" tracked by the device tracker \"{tracker_name}\", which reports it is away"
---

# Business Action: A person whose phone is away

A phone reporting it is away (device_tracker.see, as a phone integration reports), and a person in People who owns it. Both names carry a per-run tag.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: zones-have-an-away-tracked-person
operations:
  - call:
      surface: web
      module: people
      verb: hasTracker
    body:
      name: $TRACKER_NAME
      location: away
    assert:
      - expr: '.data.reported == true'
        check: Home Assistant accepted the phone's report
  - call:
      surface: web
      module: people
      verb: addTrackedPerson
    body:
      name: $PERSON_NAME
      tracker: $TRACKER_NAME
    assert:
      - expr: '.data.added == true'
        check: the person is listed in People
```
