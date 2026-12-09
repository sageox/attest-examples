---
doc-audience: human
status: validated
aliases:
  primary:
    - "the new person signs in with their own account"
---

# Business Action: The new person signs in

Signs in through the real login form with the account the owner just created.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: settings-new-person-signs-in
operations:
  - call:
      surface: web
      module: settings
      verb: memberSignsIn
    assert:
      - expr: '.data.signedIn == true'
        check: the new person reached their home after signing in
```
