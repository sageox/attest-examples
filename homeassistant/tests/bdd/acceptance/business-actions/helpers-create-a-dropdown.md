---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} creates a dropdown helper named \"{helper}\" with the options \"{first}\", \"{second}\" and \"{third}\""
---

# Business Action: Create a dropdown helper

Helpers > Create helper > Dropdown, adding each option in turn.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: helpers-create-a-dropdown
operations:
  - call:
      surface: web
      module: helpers
      verb: createDropdown
    body:
      helper: $HELPER
      first: $FIRST
      second: $SECOND
      third: $THIRD
    assert:
      - expr: '.data.created == true'
        check: Home Assistant created the dropdown
```
