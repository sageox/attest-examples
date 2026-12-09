---
doc-audience: human
status: validated
aliases:
  fast:
    - "the persons \"{first}\" and \"{second}\" are both in the zone \"{zone}\" and a zone named \"{other_zone}\" exists"
---

# Business Action: Two people in one zone, and another zone

The first person is the household's seeded "Taylor Example", who must already be in the zone (nothing is changed about them). The second is added by this run: a phone of its own reports from the zone's center (device_tracker.see with GPS, from Tools > Actions, as a phone integration does), and People adds a person (tagged per run) tracked by it. The other zone is made in Settings > Zones with a per-run tag, its center dragged on the dialog's map clear of home (Home Assistant puts a new zone where the map is centered: home).

```yaml runspec=fast
version: 2
source:
  kind: action
  id: map-two-people-and-a-zone
operations:
  - call:
      surface: web
      module: map
      verb: ensureZoneAway
    body:
      name: $OTHER_ZONE
    assert:
      - expr: '.data.exists == true'
        check: the other zone exists
      - expr: '.data.away == true'
        check: the other zone is clear of home
  - call:
      surface: web
      module: map
      verb: personIsIn
    body:
      person: $FIRST
      zone: $ZONE
    assert:
      - expr: '.data.inZone == true'
        check: the first person is in the zone
  - call:
      surface: web
      module: map
      verb: phoneAt
    body:
      person: $SECOND
      zone: $ZONE
    assert:
      - expr: '.data.reported == true'
        check: the second person's phone reported from the zone
  - call:
      surface: web
      module: people
      verb: addTrackedPerson
    body:
      name: $SECOND
      tracker: $SECOND
    assert:
      - expr: '.data.added == true'
        check: People added the second person, tracked by the phone
  - call:
      surface: web
      module: map
      verb: personIsIn
    body:
      person: $SECOND
      zone: $ZONE
    assert:
      - expr: '.data.inZone == true'
        check: the second person is in the zone
```
