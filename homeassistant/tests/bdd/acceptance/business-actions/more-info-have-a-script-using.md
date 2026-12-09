---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has a script named \"{script_name}\" that uses the \"{device}\""
---

# Business Action: A script that uses the device

A new script (Scripts > Create script, in YAML) that switches the device off, saved under the name with a per-run tag.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: more-info-have-a-script-using
operations:
  - call:
      surface: web
      module: automations
      verb: createNewScript
    assert:
      - expr: '.data.editing == true'
        check: the empty script editor opened
  - call:
      surface: web
      module: more-info
      verb: pasteScriptUsing
    body:
      name: $SCRIPT_NAME
      device: $DEVICE
    assert:
      - expr: '.data.pasted == true'
        check: the editor took the script
  - call:
      surface: web
      module: automations
      verb: saveScript
    assert:
      - expr: '.data.saved == true'
        check: Home Assistant saved the script
```
