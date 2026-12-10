---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} sees a blank profile search that lists no one"
---

# Verification: Profile Search is blank and lists no one

Reads the field and the handles listed, once every lookup answer has
reached the browser and been on screen for a second.

**Fails when:** the field holds text, or a profile is listed under an empty field.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: profiles-blank
operations:
  - call:
      surface: web
      module: profiles
      verb: results
    assert:
      - expr: '.data.settled == true'
        check: the profile search settled
      - expr: '.data.field == ""'
        check: an empty search field
      - expr: '.data.listed == "no one"'
        check: no profile listed under an empty field
```
