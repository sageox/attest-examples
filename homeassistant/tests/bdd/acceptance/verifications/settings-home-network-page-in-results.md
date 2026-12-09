---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the Network settings page in the Settings search results"
---

# Verification: The Network page is offered

The open search lists "Network" among the pages it can go to.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: settings-home-network-page-in-results
operations:
  - call:
      surface: web
      module: settings-home
      verb: pageInResults
    body:
      page: Network
    assert:
      - expr: '.data.offered == true'
        check: the search offers the Network settings page
```
