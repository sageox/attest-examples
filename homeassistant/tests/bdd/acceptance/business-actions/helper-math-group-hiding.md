---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} groups the lights of \"{room}\" as \"{group}\", on when any is on, hiding its members"
---

# Business Action: group hiding

Create helper > Group > Light, Hide members on.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: helper-math-group-hiding
operations:
  - call:
      surface: web
      module: helper-math
      verb: makeLightGroup
    body:
      group: $GROUP
      room: $ROOM
      hide: "true"
      all: "false"
    assert:
      - expr: '.data.created == true'
        check: "the group was not created"
```
