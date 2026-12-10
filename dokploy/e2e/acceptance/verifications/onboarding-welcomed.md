---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should land on the getting-started guide"
---

# Verification: Lands on the getting-started guide

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: onboarding-welcomed
operations:
  - call:
      surface: web
      module: onboarding
      verb: welcomed
    assert:
      - expr: '.data.onDashboard == true'
        check: the new admin is signed in and on the dashboard
      - expr: '.data.guideShown == true'
        check: the new admin is shown how to ship a first app
```
