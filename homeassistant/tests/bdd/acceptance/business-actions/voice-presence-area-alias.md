---
doc-audience: human
status: validated
aliases:
  primary:
    - "Jordan has an area named \"{area}\" on the floor \"{floor}\" that Assist also knows as \"{alias}\""
---

# Business Action: An area with an alias

An area with an alias. Built for the docs scenarios in voice-presence.docs.feature.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: voice-presence-area-alias
operations:
  - call:
      surface: web
      module: voice-presence
      verb: areaWithAlias
    body:
      area: $AREA
      floor: $FLOOR
      alias: $ALIAS
    assert:
      - expr: '.data.created == true'
        check: the area exists
      - expr: '.data.aliased == true'
        check: the area kept its alias
```
