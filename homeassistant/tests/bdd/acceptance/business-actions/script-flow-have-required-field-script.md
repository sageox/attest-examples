---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} has a script named \"{script}\" with a required field \"Level\" that sets the \"{light}\" to that level"
---

# Business Action: Save a script whose field is required but read bare

Saves a YAML script with a required Level field whose template reads {{ level }} with no default.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: script-flow-have-required-field-script
operations:
  - call:
      surface: web
      module: script-flow
      verb: saveFieldScript
    body:
      script: $SCRIPT
      light: $LIGHT
      mode: "required"
    assert:
      - expr: '.data.saved == true'
        check: "the script was not saved"
```
