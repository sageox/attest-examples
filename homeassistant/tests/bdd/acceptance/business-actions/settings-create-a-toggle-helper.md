---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} creates a toggle helper named \"{toggle_name}\""
---

# Business Action: Create a toggle helper

Settings > Devices & services > Helpers > Create helper > Toggle, naming it.
A toggle is the on/off switch with no device behind it that owners use for
modes like "guest mode". The driver appends a short tag to the name.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: settings-create-a-toggle-helper
operations:
  - call:
      surface: web
      module: settings
      verb: createToggle
    body:
      name: $TOGGLE_NAME
    assert:
      - expr: '.data.created == true'
        check: the new toggle is listed in Helpers
```
