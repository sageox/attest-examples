---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} removes the person \"{person}\" and the zone \"{zone}\" again"
---

# Business Action: Remove the person and the zone this run added

Settings > People > the person > Delete; then the zone's own Delete in Settings > Zones. The phone's tracker stays (Home Assistant offers no delete for a tracker reported this way).

```yaml runspec=primary
version: 2
source:
  kind: action
  id: map-remove-person-and-zone
operations:
  - call:
      surface: web
      module: map
      verb: removePerson
    body:
      person: $PERSON
    assert:
      - expr: '.data.removed == true'
        check: the person is gone
  - call:
      surface: web
      module: map
      verb: removeZone
    body:
      name: $ZONE
    assert:
      - expr: '.data.removed == true'
        check: the zone is gone
```
