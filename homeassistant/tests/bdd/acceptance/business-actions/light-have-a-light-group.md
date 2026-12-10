---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} has a light group named \"{group}\" holding the \"{first}\" and the \"{second}\""
---

# Business Action: A light group for a room

Settings > Helpers > Create helper > Group > Light group, named and holding the
two lights. A group by this name left by an earlier run is deleted first.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: light-have-a-light-group
operations:
  - call:
      surface: web
      module: light
      verb: haveLightGroup
    body:
      group: $GROUP
      first: $FIRST
      second: $SECOND
    assert:
      - expr: '.data.made == true'
        check: the light group holds both lights
```
