---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} opens the map of the network \"{network}\""
---

# Business Action: Open a network's map

The network's page > Show map.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: connectivity-open-map
operations:
  - call:
      surface: web
      module: connectivity
      verb: openMap
    body:
      network: $NETWORK
    assert:
      - expr: '.data.opened == true'
        check: the map is showing
```
