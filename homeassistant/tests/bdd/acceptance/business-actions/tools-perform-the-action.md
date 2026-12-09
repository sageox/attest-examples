---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} performs the action"
---

# Business Action: Perform the action

Presses Perform action and watches the button report how it went.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: tools-perform-the-action
operations:
  - call:
      surface: web
      module: tools
      verb: perform
    assert:
      - expr: '.data.error == null'
        check: Home Assistant reported no error
```
