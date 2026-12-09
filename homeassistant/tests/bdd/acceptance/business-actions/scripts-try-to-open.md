---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} tries to open the script \"{script}\""
---

# Business Action: Try to open a script

Opens the script's editor at its address, as a bookmark or a shared link
would, and waits for Home Assistant to draw it or refuse. The address comes
from the step that made the script (`SCRIPT_PATH`), so the person trying
need not be the one who made it. A later step judges a refusal, e.g. "Casey
should be kept out of Scripts and returned to their dashboard".

```yaml runspec=primary
version: 2
source:
  kind: action
  id: scripts-try-to-open
operations:
  - call:
      surface: web
      module: scripts
      verb: tryToOpen
    body:
      script: $SCRIPT
      path: $SCRIPT_PATH
    assert:
      - expr: '.data.outcome != "nothing"'
        check: Home Assistant answered by showing the script or by refusing it
      - expr: '.data.adminWasRefused == false'
        check: an administrator was let into the script
```
