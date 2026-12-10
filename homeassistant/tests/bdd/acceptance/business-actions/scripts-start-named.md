---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} creates a script named \"{script}\""
---

# Business Action: Start a new script with a name

A new script, in the YAML editor, with only its name so far (tagged per run). The next steps add to it.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: scripts-start-named
operations:
  - call:
      surface: web
      module: scripts
      verb: startNamed
    body:
      script: $SCRIPT
    assert:
      - expr: '.data.named == true'
        check: the new script has its name
```
