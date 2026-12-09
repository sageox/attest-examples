---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see \"{first}\" and \"{second}\" together on the zone \"{zone}\""
---

# Verification: Two people share one bubble on the zone

Home Assistant places both people in the zone, and the Map draws them as one bubble carrying both names.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: map-people-together
operations:
  - call:
      surface: web
      module: map
      verb: together
    body:
      first: $FIRST
      second: $SECOND
      zone: $ZONE
    assert:
      - expr: '.data.bothInZone == true'
        check: both people are in the zone
      - expr: '.data.together == true'
        check: the map shows them together in one bubble
```
