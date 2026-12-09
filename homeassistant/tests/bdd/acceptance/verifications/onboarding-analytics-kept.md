---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should find usage analytics turned on in the analytics settings, as chosen during onboarding"
---

# Verification: Analytics choice from onboarding is kept

A fresh load of Settings > System > Analytics shows what Home Assistant
saved from onboarding: usage sharing on, with Basic analytics that it needs.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: onboarding-analytics-kept
operations:
  - call:
      surface: web
      module: onboarding
      verb: analyticsKept
    assert:
      - expr: '.data.loaded == true'
        check: the Analytics page drew its switches
      - expr: '.data.usage == true'
        check: usage sharing chosen during onboarding is still on
      - expr: '.data.base == true'
        check: Basic analytics, which usage sharing needs, is on too
```
