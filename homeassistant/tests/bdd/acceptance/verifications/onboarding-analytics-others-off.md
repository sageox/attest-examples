---
doc-audience: human
status: validated
aliases:
  verification:
    - "the analytics options {persona} left off during onboarding should still be off"
---

# Verification: Analytics options left off in onboarding stay off

On the Analytics page already open, the choices not made during onboarding
(statistical data and diagnostics) are still off.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: onboarding-analytics-others-off
operations:
  - call:
      surface: web
      module: onboarding
      verb: analyticsKept
    body:
      inPlace: "yes"
    assert:
      - expr: '.data.loaded == true'
        check: the Analytics page drew its switches
      - expr: '.data.statistics == false'
        check: statistical data, left off during onboarding, is not shared
      - expr: '.data.diagnostics == false'
        check: diagnostics, left off during onboarding, are not shared
```
