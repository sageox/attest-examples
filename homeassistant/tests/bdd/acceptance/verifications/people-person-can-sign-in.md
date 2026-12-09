---
doc-audience: human
status: validated
aliases:
  verification:
    - "the person \"{person_name}\" should be able to sign in with the username \"{username}\""
---

# Verification: The person can sign in

The owner signs out; the person signs in with their new username and password and is greeted by name on their dashboard; the owner signs back in.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: people-person-can-sign-in
operations:
  - call:
      surface: web
      module: people
      verb: personCanSignIn
    body:
      name: $PERSON_NAME
    assert:
      - expr: '.data.signedIn == true'
        check: the person can sign in with the account they were given
      - expr: '.data.greetedByName == true'
        check: their dashboard greets them by name
```
