---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} lets Home Assistant choose its network adapters automatically again"
---

# Business Action: Choose network adapters automatically again

"Network adapter": "Autoconfigure" ticked, then Save, and a fresh load shows it kept. How the fixture starts.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: network-autoconfigure-adapters
operations:
  - call:
      surface: web
      module: network
      verb: autoconfigureAdapters
    assert:
      - expr: '.data.autoconfigure == true'
        check: Home Assistant chooses its network adapters automatically again
```
