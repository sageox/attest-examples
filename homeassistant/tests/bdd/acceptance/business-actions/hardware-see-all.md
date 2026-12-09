---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} chooses to see all hardware"
---

# Business Action: See all hardware

Opens the System hardware tab: every device the Supervisor detects, with a
search box.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: hardware-see-all
operations:
  - call:
      surface: web
      module: hardware
      verb: showAll
    assert:
      - expr: '.data.shown == true'
        check: the list of all hardware opened
```
