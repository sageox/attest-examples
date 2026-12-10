---
doc-audience: human
status: validated
aliases:
  verification:
    - "the user \"{user_name}\" should not be able to sign in"
---

# Verification: An inactive user cannot sign in

The user tries their own, correct password; the sign-in form refuses them and no dashboard opens.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: users-cannot-sign-in
operations:
  - call:
      surface: web
      module: users
      verb: canSignIn
    body:
      name: $USER_NAME
      password: new
    assert:
      - expr: '.data.signedIn == false'
        check: a deactivated account cannot get in
      - expr: '.data.refused == true'
        check: the sign-in form told them it did not work
```
