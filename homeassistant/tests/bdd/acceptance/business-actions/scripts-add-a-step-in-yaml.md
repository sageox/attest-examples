---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} adds a third step in the YAML that turns off the \"{light}\""
---

# Business Action: Add a step in the YAML

Reads the YAML the editor shows and pastes it back with one more step at the end of the sequence, the way an owner types one in.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: scripts-add-a-step-in-yaml
operations:
  - call:
      surface: web
      module: scripts
      verb: addStepInYaml
    body:
      light: $LIGHT
    assert:
      - expr: '.data.added == true'
        check: the YAML has the new step
```
