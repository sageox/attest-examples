---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the integration \"{integration}\" in the integrations list"
---

# Verification: The integration is listed

A fresh load of Settings > Devices & services lists the integration.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: integrations-integration-is-listed
operations:
  - call:
      surface: web
      module: integrations
      verb: integrationListed
    body:
      integration: $INTEGRATION
    assert:
      - expr: '.data.listed == true'
        check: the integration shows up among the configured ones
```
