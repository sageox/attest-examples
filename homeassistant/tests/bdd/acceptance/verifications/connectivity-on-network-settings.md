---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should land on the settings of the network \"{network}\""
---

# Verification: The network's settings are showing

The page the entry opened is the network's own settings.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: connectivity-on-network-settings
operations:
  - call:
      surface: web
      module: connectivity
      verb: onNetworkSettings
    body:
      network: $NETWORK
    assert:
      - expr: '.data.onIt == true'
        check: the person is on that network's settings page
```
