---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see only the network adapter \"{adapter}\" chosen in the network settings"
    - "the network adapter \"{adapter}\" should still be the only one chosen after the restart"
---

# Verification: Only that adapter is chosen

Opens Settings > System > Network afresh: "Autoconfigure" is off and only the named adapter is ticked.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: network-only-adapter-chosen
operations:
  - call:
      surface: web
      module: network
      verb: adaptersShown
    body:
      adapter: $ADAPTER
    assert:
      - expr: '.data.onlyChosen == true'
        check: Home Assistant uses only that network adapter
```
