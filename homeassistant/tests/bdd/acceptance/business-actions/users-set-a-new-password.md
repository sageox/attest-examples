---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} sets a new password for the user \"{user_name}\""
---

# Business Action: Set a new password for a user

Opens the user in Settings > People > Users, Change password, types a new password twice. The new password is generated per run and registered as a session secret before it is typed.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: users-set-a-new-password
operations:
  - call:
      surface: web
      module: users
      verb: setNewPassword
    body:
      name: $USER_NAME
    assert:
      - expr: '.data.changed == true'
        check: Home Assistant confirmed the password was changed
```
