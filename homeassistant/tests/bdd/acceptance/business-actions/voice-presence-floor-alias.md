---
doc-audience: human
status: validated
aliases:
  primary:
    - "Jordan has a floor named \"{floor}\" that Assist also knows as \"{alias}\""
---

# Business Action: A floor with an alias

A floor with an alias. Built for the docs scenarios in voice-presence.docs.feature.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: voice-presence-floor-alias
operations:
  - call:
      surface: web
      module: voice-presence
      verb: floorWithAlias
    body:
      floor: $FLOOR
      alias: $ALIAS
    assert:
      - expr: '.data.created == true'
        check: the floor exists
      - expr: '.data.aliased == true'
        check: the floor kept its alias
```
