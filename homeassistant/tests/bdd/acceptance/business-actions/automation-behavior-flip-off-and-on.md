---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} flips \"{helper}\" off and on again"
---

# Business Action: Switch a toggle off and on again

From the toggle's own dialog: off, then on, each waited for.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: automation-behavior-flip-off-and-on
operations:
  - call:
      surface: web
      module: automation-behavior
      verb: flipOffAndOn
    body:
      helper: $HELPER
    assert:
      - expr: '.data.switched == true'
        check: the toggle switched off and back on
```
