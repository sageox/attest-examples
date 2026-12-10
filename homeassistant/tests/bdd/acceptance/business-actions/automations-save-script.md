---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} saves the script"
---

# Business Action: Save the script

Presses Save; a new script with a name moves to its own address.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: automations-save-script
operations:
  - call:
      surface: web
      module: automations
      verb: saveScript
    assert:
      - expr: '.data.saved == true'
        check: Home Assistant saved the script
```
