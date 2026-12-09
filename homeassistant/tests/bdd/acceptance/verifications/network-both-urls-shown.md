---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see both addresses in the network settings"
---

# Verification: Both addresses shown

The "Home Assistant URL" card, as it is showing: both fields hold the addresses the scenario set.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: network-both-urls-shown
operations:
  - call:
      surface: web
      module: network
      verb: urlsShown
    assert:
      - expr: '.data.internalShown == true'
        check: the address for use inside the home is shown
      - expr: '.data.externalShown == true'
        check: the address for use outside the home is shown
```
