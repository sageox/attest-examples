---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} picks only the network adapter \"{adapter}\" for Home Assistant to use"
---

# Business Action: Choose one network adapter

Settings > System > Network, "Network adapter": "Autoconfigure" off, only the named adapter ticked, then Save.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: network-pick-only-adapter
operations:
  - call:
      surface: web
      module: network
      verb: pickOnlyAdapter
    body:
      adapter: $ADAPTER
    assert:
      - expr: '.data.onlyChosen == true'
        check: only that adapter is chosen
```
