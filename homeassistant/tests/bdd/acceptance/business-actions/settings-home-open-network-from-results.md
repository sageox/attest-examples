---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} opens the Network settings page from the Settings search results"
---

# Business Action: Open the Network page from the search

Presses "Network" in the open search and waits for its address.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: settings-home-open-network-from-results
operations:
  - call:
      surface: web
      module: settings-home
      verb: openPageFromResults
    body:
      page: Network
      path: /config/network
    assert:
      - expr: '.data.arrived == true'
        check: the search took Jordan to the Network settings
```
