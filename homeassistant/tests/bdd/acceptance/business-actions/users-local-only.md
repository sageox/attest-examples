---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} allows the user \"{user_name}\" to log in only from the home network"
---

# Business Action: Local access only

The user's details in Settings > People > Users: "Local access only" ("Can only log in from the local network") turned on and saved, then read back from the details opened again.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: users-local-only
operations:
  - call:
      surface: web
      module: users
      verb: localOnly
    body:
      name: $USER_NAME
    assert:
      - expr: '.data.saved == true'
        check: the user's details saved
      - expr: '.data.localOnly == true'
        check: the user is limited to the home network when their details are opened again
```
