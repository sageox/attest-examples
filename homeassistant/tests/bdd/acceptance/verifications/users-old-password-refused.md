---
doc-audience: human
status: validated
aliases:
  verification:
    - "the user \"{user_name}\" should not be able to sign in with the old password"
---

# Verification: The old password no longer works

The user tries the old password; the sign-in form refuses it with a message and no dashboard opens.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: users-old-password-refused
operations:
  - call:
      surface: web
      module: users
      verb: canSignIn
    body:
      name: $USER_NAME
      password: old
    assert:
      - expr: '.data.signedIn == false'
        check: the old password no longer lets anyone in
      - expr: '.data.refused == true'
        check: the sign-in form told them it did not work
```
