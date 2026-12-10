---
doc-audience: human
status: validated
aliases:
  verification:
    - "the user \"{user_name}\" should be able to sign in with the new password"
---

# Verification: The new password works

The owner signs out, the user signs in with the new password and reaches a dashboard, and the owner signs back in.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: users-signs-in-with-new-password
operations:
  - call:
      surface: web
      module: users
      verb: canSignIn
    body:
      name: $USER_NAME
      password: new
    assert:
      - expr: '.data.signedIn == true'
        check: the user can sign in with the password they were given
```
