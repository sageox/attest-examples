---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} makes the user \"{user_name}\" an administrator"
---

# Business Action: Make a user an administrator

Opens the user, turns Administrator on, and saves.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: users-make-administrator
operations:
  - call:
      surface: web
      module: users
      verb: makeAdmin
    body:
      name: $USER_NAME
    assert:
      - expr: '.data.saved == true'
        check: the change was saved
      - expr: '.data.group == "Administrators"'
        check: Users now lists them as an administrator
```
