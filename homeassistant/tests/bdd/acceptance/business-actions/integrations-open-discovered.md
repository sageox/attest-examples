---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} opens the discovered \"{integration}\" from the list of devices waiting to be set up"
---

# Business Action: Open a discovered device

Settings > Devices & services, the Discovered card for it, its Add button.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: integrations-open-discovered
operations:
  - call:
      surface: web
      module: integrations
      verb: openDiscovered
    body:
      integration: $INTEGRATION
    assert:
      - expr: '.data.opened == true'
        check: its setup started
```
