---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} flips \"{helper}\" on"
---

# Business Action: Switch a toggle on

From the toggle's own dialog. Done once Home Assistant reports it on; notes when, on Home Assistant's clock.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: automation-behavior-flip-on
operations:
  - call:
      surface: web
      module: automation-behavior
      verb: flip
    body:
      helper: $HELPER
      state: "on"
    assert:
      - expr: '.data.switched == true'
        check: the toggle switched on
```
