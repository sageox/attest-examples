---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} creates a script that turns off the \"{light}\""
---

# Business Action: Create a script in the visual editor

Scripts > Create script > Create new script, then a "Turn off light" step
aimed at the light, in the visual editor. Naming it happens on save ("saves
the script as"): HA keeps Rename disabled until a script is saved.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: scripts-create
operations:
  - call:
      surface: web
      module: scripts
      verb: create
    body:
      light: $LIGHT
    assert:
      - expr: '.data.added == true'
        check: the script has a step that turns off the light
```
