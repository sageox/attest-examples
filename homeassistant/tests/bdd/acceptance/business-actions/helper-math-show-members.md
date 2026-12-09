---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} turns off Hide members for the group \"{group}\""
---

# Business Action: show members

The group's options.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: helper-math-show-members
operations:
  - call:
      surface: web
      module: helper-math
      verb: setHideMembers
    body:
      group: $GROUP
      hide: "false"
    assert:
      - expr: '.data.changed == true'
        check: "the group settings did not save"
```
