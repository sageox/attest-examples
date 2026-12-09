---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} has a script named \"{script}\" that switches off everything labeled \"{label}\""
---

# Business Action: Save a script aimed at a label

Saves a YAML script whose homeassistant.turn_off targets the label itself.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: organizing-have-label-script
operations:
  - call:
      surface: web
      module: organizing
      verb: saveLabelScript
    body:
      script: $SCRIPT
      label: $LABEL
    assert:
      - expr: '.data.saved == true'
        check: "the script was not saved"
```
