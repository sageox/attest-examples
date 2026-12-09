---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} lets the person \"{person_name}\" log in with the username \"{username}\""
---

# Business Action: Let a person log in

Opens the person, turns on Allow login, and creates their account with the given username (plus the per-run tag) and a password new per run, then saves the person.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: people-let-a-person-log-in
operations:
  - call:
      surface: web
      module: people
      verb: allowLogin
    body:
      name: $PERSON_NAME
      username: $USERNAME
    assert:
      - expr: '.data.saved == true'
        check: the person was saved with their new account
```
