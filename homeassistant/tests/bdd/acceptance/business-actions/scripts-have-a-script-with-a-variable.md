---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has a script named \"{script}\" with a variable and two steps"
---

# Business Action: Have a script with a variable and two steps

Sets up a saved script written in YAML in the order people write one: the name, a `variables:` section, then two steps that turn lights off. That order is what frontend#54528 lost when a script was duplicated.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: scripts-have-a-script-with-a-variable
operations:
  - call:
      surface: web
      module: scripts
      verb: haveScript
    body:
      script: $SCRIPT
      kind: variable-and-two-steps
    assert:
      - expr: '.data.saved == true'
        check: Home Assistant saved the script
```
