---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} gives the script an input called \"{field}\" with a default of {default}"
---

# Business Action: Give the script a number input

Adds a required number field, 1 to 100, prefilled with the default, to the script being written in YAML. The script's dialog asks for it on every run.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: scripts-add-a-number-input
operations:
  - call:
      surface: web
      module: scripts
      verb: addNumberInput
    body:
      field: $FIELD
      default: $DEFAULT
    assert:
      - expr: '.data.added == true'
        check: the script has the input
```
