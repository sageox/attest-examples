---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} signs back in on the same browser"
---

# Business Action: Sign back in on the same browser

The owner signs in again on the browser the household member just used.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: dashboards-admin-owner-signs-back-in
operations:
  - call:
      surface: web
      module: dashboards-admin
      verb: signInHere
    body:
      as: owner
    assert:
      - expr: '.data.signedIn == true'
        check: the owner reached a dashboard after signing in
```
