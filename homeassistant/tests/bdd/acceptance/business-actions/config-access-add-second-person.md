---
doc-audience: human
status: draft
aliases:
  primary:
    - "{persona} adds a second user who can sign in, named \"{name}\""
---

# Business Action: Add a second user

Settings > People > Users > Add user (not an administrator), with a per-run
tag on the name.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: config-access-add-second-person
operations:
  - call:
      surface: web
      module: config-access
      verb: addSecondPerson
    body:
      name: $NAME
    assert:
      - expr: '.data.added == true'
        check: "the second user is in the user list"
```
