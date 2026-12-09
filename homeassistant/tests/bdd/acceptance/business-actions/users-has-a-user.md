---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has a user named \"{user_name}\" who can log in"
    - "{persona} has a user named \"{user_name}\" who can log in but is not an administrator"
---

# Business Action: A user who can log in

Adds the account through Settings > People > Users > Add user, without administrator rights, with a password new per run.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: users-has-a-user
operations:
  - call:
      surface: web
      module: users
      verb: hasUser
    body:
      name: $USER_NAME
      admin: no
    assert:
      - expr: '.data.added == true'
        check: the user to work with exists
```
