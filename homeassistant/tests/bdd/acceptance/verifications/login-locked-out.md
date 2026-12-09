---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should be locked out of Home Assistant from this browser"
---

# Verification: Locked out of Home Assistant from this browser

Loading Home Assistant again gets its bare refusal of a banned address, "403:
Forbidden", and no sign-in form.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: login-locked-out
operations:
  - call:
      surface: web
      module: login
      verb: lockedOut
    assert:
      - expr: '.data.forbidden == true'
        check: Home Assistant refuses this browser outright
      - expr: '.data.form == false'
        check: there is no sign-in form to try again
```
