---
doc-audience: human
status: draft
aliases:
  primary:
    - "{persona} deletes the kitchen tablet's sign-in from her profile"
---

# Business Action: Delete the tablet's sign-in

Profile > Security > Refresh tokens: the one sign-in that is not "Your
current session" is the tablet's; its menu > Delete, confirmed.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: config-access-delete-tablet-sign-in
operations:
  - call:
      surface: web
      module: config-access
      verb: deleteOtherSignIn
    assert:
      - expr: '.data.others == 1'
        check: exactly one other device was signed in
      - expr: '.data.deleted == true'
        check: the tablet's sign-in left the list
```
