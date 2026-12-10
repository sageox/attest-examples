---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} adds \"{person_name}\" as a household {role} who can sign in"
---

# Business Action: Add a person who can sign in

Settings > People > Add person, with Allow login on: Home Assistant creates their account with a username and password. `role` is `member` (no admin rights, the default) or `administrator`. The password is new per run and registered as a session secret before it is typed.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: settings-add-a-person-who-can-sign-in
operations:
  - call:
      surface: web
      module: settings
      verb: addPerson
    body:
      name: $PERSON_NAME
      admin: $ROLE
    assert:
      - expr: '.data.added == true'
        check: the person is listed in People with their own account
```
