---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} goes to another page and comes back to the devices list"
---

# Business Action: Leave the devices list and come back

The Entities tab, then the Devices tab again: the way a person steps away and returns.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: devices-away-and-back
operations:
  - call:
      surface: web
      module: devices
      verb: awayAndBack
    assert:
      - expr: '.data.back == true'
        check: the devices list is showing again
```
