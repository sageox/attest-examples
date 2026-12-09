---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} duplicates the script \"{script}\" and names the copy \"{copy}\""
---

# Business Action: Duplicate a script

Editor menu > Duplicate opens an unnamed copy; Save asks for its name. The run's tag stays on the copy's name.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: scripts-duplicate
operations:
  - call:
      surface: web
      module: scripts
      verb: duplicate
    body:
      script: $SCRIPT
      copy: $COPY
    assert:
      - expr: '.data.copying == true'
        check: Home Assistant opened a copy
      - expr: '.data.saved == true'
        check: Home Assistant saved the copy under its name
```
