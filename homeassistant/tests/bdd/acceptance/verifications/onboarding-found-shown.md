---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see \"{integration}\" among the devices and services Home Assistant found during onboarding"
---

# Verification: Onboarding shows what Home Assistant found

The last onboarding screen lists what Home Assistant found on the network
or set up by itself, one badge per integration; the named one is among them.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: onboarding-found-shown
operations:
  - call:
      surface: web
      module: onboarding
      verb: foundShown
    body:
      integration: $INTEGRATION
    assert:
      - expr: '.data.shown == true'
        check: onboarding showed what Home Assistant found
      - expr: '.data.listed == true'
        check: the integration for the device on the network is among what was found
```
