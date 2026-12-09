---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see which integration the device \"{device}\" was matched to"
---

# Verification: The integration the device matched

Settings > Devices & services shows a "Discovered" card for the device, naming the integration that recognized it and offers to set it up.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: network-discovery-matched-integration
operations:
  - call:
      surface: web
      module: network-discovery
      verb: matchedIntegration
    body:
      device: $DEVICE
    assert:
      - expr: '.data.matched == true'
        check: a discovered card names the integration the device matched
```
