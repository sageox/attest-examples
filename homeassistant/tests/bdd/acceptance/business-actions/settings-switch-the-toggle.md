---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} turns the new toggle {toggle_state}"
---

# Business Action: Switch the toggle

Opens the toggle and flips its switch. `toggle_state` is `on` or `off`. A new
toggle starts off, so turning it on is a real change.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: settings-switch-the-toggle
operations:
  - call:
      surface: web
      module: settings
      verb: switchToggle
    body:
      state: $TOGGLE_STATE
    assert:
      - expr: '.data.switched == true'
        check: the toggle changed to the state the owner chose
```
