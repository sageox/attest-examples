---
doc-audience: human
status: validated
aliases:
  primary:
    - "Jordan has an area named \"{area}\" without a floor or an alias"
---

# Business Action: An area without alias

An area without alias. Built for the docs scenarios in voice-presence.docs.feature.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: voice-presence-area-plain
operations:
  - call:
      surface: web
      module: voice-presence
      verb: areaWithAlias
    body:
      area: $AREA
    assert:
      - expr: '.data.created == true'
        check: the area exists
```
