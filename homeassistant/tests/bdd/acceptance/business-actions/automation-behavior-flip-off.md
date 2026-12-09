---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} flips \"{helper}\" off"
---

# Business Action: Switch a toggle off

From the toggle's own dialog. Done once Home Assistant reports it off.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: automation-behavior-flip-off
operations:
  - call:
      surface: web
      module: automation-behavior
      verb: flip
    body:
      helper: $HELPER
      state: "off"
    assert:
      - expr: '.data.switched == true'
        check: the toggle switched off
```
