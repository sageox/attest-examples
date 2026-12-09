---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} turns on the helper \"{helper}\""
---

# Business Action: Turn a toggle helper on

Opens the toggle's own dialog and switches it on.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: helpers-turn-on
operations:
  - call:
      surface: web
      module: helpers
      verb: turnOn
    body:
      helper: $HELPER
    assert:
      - expr: '.data.on == true'
        check: the toggle shows On
```
