---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see \"{first}\" and \"{second}\" listed there"
---

# Verification: The zone lists both people

The zone's detail in the overview counts at least two people in it and lists both as having entered it.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: map-people-listed-in-zone
operations:
  - call:
      surface: web
      module: map
      verb: listedInZone
    body:
      first: $FIRST
      second: $SECOND
    assert:
      - expr: '.data.both == true'
        check: the zone lists both people
```
