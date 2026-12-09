---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the onboarding welcome with a way to create a smart home"
---

# Verification: Onboarding welcome is shown

A never-set-up instance greets the visitor with the onboarding welcome and
the "Create my smart home" action, not a login form or an error.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: onboarding-welcome-is-shown
operations:
  - call:
      surface: web
      module: onboarding
      verb: welcome
    assert:
      - expr: '.data.heading == "Welcome!"'
        check: the welcome heading is shown
      - expr: '.data.canCreate == true'
        check: the visitor can start creating a smart home
```
