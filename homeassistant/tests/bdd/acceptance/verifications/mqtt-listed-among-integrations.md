---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see MQTT among the integrations"
---

# Verification: MQTT among the integrations

Settings > Devices & services shows an MQTT card.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: mqtt-listed-among-integrations
operations:
  - call:
      surface: web
      module: mqtt
      verb: listedAmongIntegrations
    assert:
      - expr: '.data.listed == true'
        check: MQTT is listed among the integrations
```
