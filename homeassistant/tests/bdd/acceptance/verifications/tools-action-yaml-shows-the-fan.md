---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the fan \"{fan}\" and the speed of {percent} percent in the YAML"
---

# Verification: The YAML holds what was picked

The YAML the editor switched to names the fan as the target and carries the speed that was set in the form.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: tools-action-yaml-shows-the-fan
operations:
  - call:
      surface: web
      module: tools
      verb: yamlShows
    body:
      entity: $FAN
      field: "percentage"
      value: $PERCENT
    assert:
      - expr: '.data.namesTarget == true'
        check: the YAML targets the fan picked in the form
      - expr: '.data.hasField == true'
        check: the YAML carries the speed set in the form
```
