---
doc-audience: human
status: validated
aliases:
  primary:
    - "the household member signs out"
---

# Business Action: The household member signs out

Logs out from the profile page, back to the sign-in form.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: dashboards-admin-member-signs-out
operations:
  - call:
      surface: web
      module: settings
      verb: signOut
    assert:
      - expr: '.data.signedOut == true'
        check: signing out returned to the sign-in form
```
