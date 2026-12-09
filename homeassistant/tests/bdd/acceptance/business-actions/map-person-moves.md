---
doc-audience: human
status: validated
aliases:
  primary:
    - "\"{person}\" moves to the zone \"{zone}\""
---

# Business Action: A person's phone reports from another zone

The phone this run gave the person reports from the zone's center (device_tracker.see with GPS, from Tools > Actions); Home Assistant then places the person there.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: map-person-moves
operations:
  - call:
      surface: web
      module: map
      verb: moveTo
    body:
      person: $PERSON
      zone: $ZONE
    assert:
      - expr: '.data.reported == true'
        check: the phone reported from the zone
      - expr: '.data.inZone == true'
        check: Home Assistant placed the person in the zone
```
