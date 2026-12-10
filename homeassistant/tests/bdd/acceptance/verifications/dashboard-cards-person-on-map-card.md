---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see \"{person}\" on the map card at the zone \"{zone}\""
---

# Verification: The person on the map card, at the zone

Opens the dashboard afresh. The map card draws the person's marker, and it sits
at the zone: in the zone's bubble just above its marker, or on it.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: dashboard-cards-person-on-map-card
operations:
  - call:
      surface: web
      module: dashboard-cards
      verb: personOnMapCard
    body:
      person: $PERSON
      zone: $ZONE
    assert:
      - expr: '.data.drawn == true'
        check: the map card shows the person
      - expr: '.data.zoneShown == true'
        check: the map card shows the zone
      - expr: '.data.atZone == true'
        check: the person is shown at the zone they are in
```
