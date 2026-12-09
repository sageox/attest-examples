---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} creates a toggle helper named \"{helper}\" from {from}"
---

# Business Action: Create a toggle helper

A toggle is an on/off switch with no device behind it, for modes like guest mode. From "the Helpers page": Helpers > Create helper > Toggle. From "Add device": Devices > Add device, which searches integrations and helpers alike, then Toggle. Named with this run's tag.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: helpers-create-a-toggle
operations:
  - call:
      surface: web
      module: helpers
      verb: createToggle
    body:
      helper: $HELPER
      from: $FROM
    assert:
      - expr: '.data.created == true'
        check: Home Assistant created the toggle
```
