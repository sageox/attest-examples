---
doc-audience: human
status: validated
aliases:
  primary:
    - "the user \"{user_name}\" tries to sign in from outside the home network"
---

# Business Action: The user signs in from outside the home

The owner signs out; the user opens Home Assistant at the outside address (the reverse proxy) and signs in with their own, correct password. Whatever the sign-in form answers is kept for the Then; the owner signs back in at home.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: users-sign-in-from-outside
operations:
  - call:
      surface: web
      module: users
      verb: signInFromOutside
    body:
      name: $USER_NAME
    assert:
      - expr: '.data.answered == true'
        check: Home Assistant answered the sign-in from outside the home
```
