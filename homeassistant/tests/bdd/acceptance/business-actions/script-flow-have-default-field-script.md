---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} has a script named \"{script}\" with a required field \"Level\" that sets the \"{light}\" to that level, or 40 percent if none is given"
---

# Business Action: Save a script whose template has a default

Saves a YAML script with a required Level field whose template reads {{ level | default(40) }}.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: script-flow-have-default-field-script
operations:
  - call:
      surface: web
      module: script-flow
      verb: saveFieldScript
    body:
      script: $SCRIPT
      light: $LIGHT
      mode: "default"
    assert:
      - expr: '.data.saved == true'
        check: "the script was not saved"
```
