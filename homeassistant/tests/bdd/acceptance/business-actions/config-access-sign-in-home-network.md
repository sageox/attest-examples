---
doc-audience: human
status: draft
aliases:
  primary:
    - "{persona} signs in from the home network as \"{name}\""
---

# Business Action: Sign in from the home network

On the sign-in page: Trusted Networks (from "Or log in with" when it is not
the first way offered), the user by name if Home Assistant asks, Log in.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: config-access-sign-in-home-network
operations:
  - call:
      surface: web
      module: config-access
      verb: signInFromHomeNetwork
    body:
      name: $NAME
    assert:
      - expr: '.data.signedIn == true'
        check: "signed in without a password"
```
