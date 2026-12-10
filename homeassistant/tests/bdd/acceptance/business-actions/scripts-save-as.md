---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} saves the script as \"{script}\""
---

# Business Action: Save a new script under a name

Presses Save on a new script; Home Assistant asks for its name, which is
typed (with this run's tag) and confirmed. Passes once the script moved to
its own address, which only a saved script has.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: scripts-save-as
operations:
  - call:
      surface: web
      module: scripts
      verb: saveAs
    body:
      script: $SCRIPT
    assert:
      - expr: '.data.saved == true'
        check: Home Assistant saved the script under that name
```
