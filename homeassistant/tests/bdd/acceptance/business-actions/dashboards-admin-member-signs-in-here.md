---
doc-audience: human
status: validated
aliases:
  primary:
    - "the household member signs in on the same browser"
---

# Business Action: The household member signs in on the same browser

On the browser that was just signed out, the household member (no admin rights) signs in with their own account.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: dashboards-admin-member-signs-in-here
operations:
  - call:
      surface: web
      module: dashboards-admin
      verb: signInHere
    body:
      as: member
    assert:
      - expr: '.data.signedIn == true'
        check: the household member reached a dashboard after signing in
```
