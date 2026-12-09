---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see \"{person}\" on the map"
---

# Verification: A person on the Map

The open Map draws the person's marker, alone or in the bubble of the zone
they are in. Their place comes from the device tracker linked to them.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: common-person-on-map
operations:
  - call:
      surface: web
      module: fixture
      verb: personOnMap
    body:
      person: $PERSON
    assert:
      - expr: '.data.drawn == true'
        check: the Map shows where the person is
```
