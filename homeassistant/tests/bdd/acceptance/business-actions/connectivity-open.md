---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} opens Connectivity in Settings"
---

# Business Action: Open Connectivity in Settings

Settings > Connectivity: one entry per network the home uses.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: connectivity-open
operations:
  - call:
      surface: web
      module: connectivity
      verb: openConnectivity
    assert:
      - expr: '.data.opened == true'
        check: Connectivity opened with its networks listed
```
