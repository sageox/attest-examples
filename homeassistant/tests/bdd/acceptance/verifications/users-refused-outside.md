---
doc-audience: human
status: validated
aliases:
  verification:
    - "the user \"{user_name}\" should be refused because they are outside the home network"
---

# Verification: Refused outside the home

The sign-in from outside did not open a dashboard, and the form said why in Home Assistant's own words: "Login blocked: User cannot authenticate remotely". A wrong password or a different instance would say "Invalid username or password" instead.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: users-refused-outside
operations:
  - call:
      surface: web
      module: users
      verb: refusedFromOutside
    body:
      name: $USER_NAME
    assert:
      - expr: '.data.signedIn == false'
        check: the user could not get in from outside the home
      - expr: '.data.toldOutside == true'
        check: Home Assistant told them they cannot sign in from outside the home network
```
