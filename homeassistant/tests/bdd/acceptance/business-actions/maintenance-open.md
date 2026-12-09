---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} opens Maintenance"
---

# Business Action: Open Maintenance

Opens the Maintenance dashboard and waits for its tiles.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: maintenance-open
operations:
  - call:
      surface: web
      module: maintenance
      verb: open
    assert:
      - expr: '.data.opened == true'
        check: Maintenance opened
```
