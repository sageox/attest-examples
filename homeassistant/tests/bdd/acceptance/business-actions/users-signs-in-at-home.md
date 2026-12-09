---
doc-audience: human
status: validated
aliases:
  primary:
    - "the user \"{user_name}\" signs in from the home network"
---

# Business Action: The user signs in at home

The owner signs out (as when handing over a tablet) and the user signs in at Home Assistant's own address on the home network.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: users-signs-in-at-home
operations:
  - call:
      surface: web
      module: users
      verb: userSignsIn
    body:
      name: $USER_NAME
    assert:
      - expr: '.data.signedIn == true'
        check: the user can sign in from the home network
```
