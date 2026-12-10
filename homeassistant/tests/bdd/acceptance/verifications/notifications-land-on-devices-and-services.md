---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should land on Devices & services"
---

# Verification: Lands on Devices & services

Settings > Devices & services (the Integrations screen) is drawn.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: notifications-land-on-devices-and-services
operations:
  - call:
      surface: web
      module: home
      verb: onScreen
    body:
      screen: "Integrations"
    assert:
      - expr: '.data.shown == true'
        check: Devices & services is showing
```
