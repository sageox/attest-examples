---
doc-audience: human
status: validated
aliases:
  primary:
    - "the user \"{user_name}\" signs in with the new account"
---

# Business Action: The user signs in with the new account

The owner signs out (as when handing over a tablet) and the new account signs in through the real login form.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: users-user-signs-in
operations:
  - call:
      surface: web
      module: users
      verb: userSignsIn
    body:
      name: $USER_NAME
    assert:
      - expr: '.data.signedIn == true'
        check: the new account can sign in
```
