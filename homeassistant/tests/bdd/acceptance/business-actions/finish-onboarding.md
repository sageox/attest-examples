---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} finishes onboarding"
---

# Business Action: Finish onboarding

Presses "Finish" on the last screen and waits to arrive in the app.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: finish-onboarding
operations:
  - call:
      surface: web
      module: onboarding
      verb: finish
    assert:
      - expr: '.data.finished == true'
        check: finishing onboarding opened the dashboard
```
