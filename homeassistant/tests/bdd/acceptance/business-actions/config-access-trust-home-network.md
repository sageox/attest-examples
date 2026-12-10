---
doc-audience: human
status: draft
aliases:
  primary:
    - "{persona} lets the home network sign in without a password, listing trusted networks {order} the homeassistant provider"
---

# Business Action: Trust the home network

configuration.yaml with a trusted_networks auth provider (every private
range: the home network) that may skip the login, listed `after` or `before`
the homeassistant provider. Auth providers load at startup: Home Assistant
restarts.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: config-access-trust-home-network
operations:
  - call:
      surface: web
      module: config-access
      verb: trustHomeNetwork
    body:
      order: $ORDER
    assert:
      - expr: '.data.placed == true'
        check: "configuration.yaml was written with the trusted networks"
      - expr: '.data.restarted == true'
        check: "Home Assistant restarted and came back"
```
