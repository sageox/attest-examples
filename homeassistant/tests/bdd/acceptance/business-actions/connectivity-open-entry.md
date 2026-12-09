---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} opens the entry for the network \"{network}\""
---

# Business Action: Open a network's entry

Presses the network's entry in Connectivity.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: connectivity-open-entry
operations:
  - call:
      surface: web
      module: connectivity
      verb: openNetworkEntry
    body:
      network: $NETWORK
    assert:
      - expr: '.data.opened == true'
        check: the entry led to the network's own page
```
