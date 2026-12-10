---
doc-audience: human
status: validated
aliases:
  verification:
    - "both addresses should still be set after the restart"
---

# Verification: Both addresses kept

Opens Settings > System > Network afresh: both fields still hold the addresses the scenario set.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: network-both-urls-kept
operations:
  - call:
      surface: web
      module: network
      verb: urlsShown
    body:
      fresh: true
    assert:
      - expr: '.data.internalShown == true'
        check: the address for use inside the home was kept
      - expr: '.data.externalShown == true'
        check: the address for use outside the home was kept
```
