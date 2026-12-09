---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} creates an owner account named \"{owner_name}\""
---

# Business Action: Create an owner account

Enters the owner's name and a fresh password (generated per run, masked in
every output), keeps the username Home Assistant suggests from the name, and
presses "Create account".

```yaml runspec=primary
version: 2
source:
  kind: action
  id: create-an-owner-account
operations:
  - call:
      surface: web
      module: onboarding
      verb: createOwner
    body:
      name: $OWNER_NAME
    assert:
      - expr: '.data.usernameSuggested == true'
        check: Home Assistant suggested a username from the name
      - expr: '.data.created == true'
        check: Home Assistant accepted the new owner account
```
