---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the user \"{user_name}\" in the users list"
---

# Verification: The user is listed

A fresh load of Settings > People > Users lists the account under the name it was given.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: users-user-is-listed
operations:
  - call:
      surface: web
      module: users
      verb: userListed
    body:
      name: $USER_NAME
    assert:
      - expr: '.data.listed == true'
        check: the account shows up in Users
```
