---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} creates the first admin account named \"{name}\" \"{last_name}\""
---

# Business Action: Create the first admin

Fills in "Setup the server" with a generated email and password (the password
is registered as a secret before it is typed) and presses Register.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: onboarding-create-first-admin
operations:
  - call:
      surface: web
      module: onboarding
      verb: register
    body:
      name: $NAME
      lastName: $LAST_NAME
    assert:
      - expr: '.data.registered == true'
        check: Dokploy accepted the first admin and opened the dashboard
```
