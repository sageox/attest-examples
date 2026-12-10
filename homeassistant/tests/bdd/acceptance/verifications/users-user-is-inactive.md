---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the user \"{user_name}\" marked as inactive in the users list"
---

# Verification: The user is shown as inactive

A fresh load of Users shows the account without the Active check.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: users-user-is-inactive
operations:
  - call:
      surface: web
      module: users
      verb: userInactive
    body:
      name: $USER_NAME
    assert:
      - expr: '.data.listed == true'
        check: the account is still listed
      - expr: '.data.inactive == true'
        check: Users shows the account as inactive
```
