---
doc-audience: human
status: validated
aliases:
  verification:
    - "the discovered \"{integration}\" should no longer be waiting to be set up"
---

# Verification: Nothing left to set up

A fresh Devices & services page: no Discovered card for it.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: integrations-no-longer-discovered
operations:
  - call:
      surface: web
      module: integrations
      verb: noLongerDiscovered
    body:
      integration: $INTEGRATION
    assert:
      - expr: '.data.gone == true'
        check: it is no longer offered for setup
```
