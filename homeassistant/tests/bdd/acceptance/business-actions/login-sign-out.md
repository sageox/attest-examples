---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} signs out"
---

# Business Action: Sign out

Profile > Log out, then "Log out" in the confirmation. Passes once Home Assistant shows its sign-in page and nobody is signed in in this browser.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: login-sign-out
operations:
  - call:
      surface: web
      module: login
      verb: signOut
    assert:
      - expr: '.data.signedOut == true'
        check: Home Assistant signed them out and showed the sign-in page
```
