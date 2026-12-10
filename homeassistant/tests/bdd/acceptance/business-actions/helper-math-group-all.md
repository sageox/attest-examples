---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} groups the lights of \"{room}\" as \"{group}\", on only when every light is on"
---

# Business Action: group all

All entities on.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: helper-math-group-all
operations:
  - call:
      surface: web
      module: helper-math
      verb: makeLightGroup
    body:
      group: $GROUP
      room: $ROOM
      hide: "false"
      all: "true"
    assert:
      - expr: '.data.created == true'
        check: "the group was not created"
```
