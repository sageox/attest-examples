---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} adds a user named \"{user_name}\" who can log in but is not an administrator"
---

# Business Action: Add a user who is not an administrator

Settings > People > Users > Add user: display name, username and a password new per run, with Administrator left off. The driver appends a short tag to the name so an earlier run's account never answers for this one.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: users-add-a-user
operations:
  - call:
      surface: web
      module: users
      verb: addUser
    body:
      name: $USER_NAME
      admin: no
    assert:
      - expr: '.data.added == true'
        check: the new user is listed in Users
```
