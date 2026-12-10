---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see two-factor authentication turned on in their profile"
---

# Verification: Two-factor shows as on

Profile > Security lists the authenticator app with a Disable button: it is on.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: login-two-factor-on-in-profile
operations:
  - call:
      surface: web
      module: login
      verb: twoFactorOn
    assert:
      - expr: '.data.on == true'
        check: the profile shows the authenticator app turned on
```
