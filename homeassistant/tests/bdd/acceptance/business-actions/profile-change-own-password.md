---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} changes their own password"
---

# Business Action: Change their own password

Profile > Security > Change password, with a new generated password (registered private). Asked whether to log out every device, the person keeps this one.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: profile-change-own-password
operations:
  - call:
      surface: web
      module: profile
      verb: changeOwnPassword
    assert:
      - expr: '.data.changed == true'
        check: Home Assistant said the password changed
```
