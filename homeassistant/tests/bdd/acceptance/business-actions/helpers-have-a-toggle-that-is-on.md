---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has a toggle helper named \"{helper}\" that is on"
---

# Business Action: Have a toggle helper that is on

Sets up a toggle helper through Helpers > Create helper > Toggle, then switches it on from its own dialog.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: helpers-have-a-toggle-that-is-on
operations:
  - call:
      surface: web
      module: helpers
      verb: haveToggle
    body:
      helper: $HELPER
      on: yes
    assert:
      - expr: '.data.created == true'
        check: Home Assistant created the toggle
      - expr: '.data.on == true'
        check: the toggle is on
```
