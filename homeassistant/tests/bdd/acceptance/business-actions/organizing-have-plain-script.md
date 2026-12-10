---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} has a plain script named \"{script}\" that does nothing yet"
---

# Business Action: Save a script that does nothing yet

Saves a YAML script with an empty sequence, so the Scripts list has something to filter.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: organizing-have-plain-script
operations:
  - call:
      surface: web
      module: organizing
      verb: plainScript
    body:
      script: $SCRIPT
    assert:
      - expr: '.data.saved == true'
        check: "the script was not saved"
```
