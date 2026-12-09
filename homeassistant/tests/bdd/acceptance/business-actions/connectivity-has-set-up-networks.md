---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has set up the networks \"{first}\", \"{second}\" and \"{third}\""
---

# Business Action: The home has three networks set up

Sets each network up through Add integration, unless this instance already has it.
Zigbee and Z-Wave are the home's mock radios (ha/sidecars/README.md); Thread needs
no radio to be set up.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: connectivity-has-set-up-networks
operations:
  - call:
      surface: web
      module: connectivity
      verb: setUpNetworks
    body:
      first: $FIRST
      second: $SECOND
      third: $THIRD
    assert:
      - expr: '.data.allSetUp == true'
        check: every network is set up in Home Assistant
```
