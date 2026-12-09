---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} re-interviews the device \"{device}\""
---

# Business Action: Re-interview a device

The device page's menu > Re-interview > Start re-interview.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: connectivity-reinterview
operations:
  - call:
      surface: web
      module: connectivity
      verb: reinterview
    body:
      device: $DEVICE
    assert:
      - expr: '.data.complete == true'
        check: Home Assistant finished interviewing the device
```
