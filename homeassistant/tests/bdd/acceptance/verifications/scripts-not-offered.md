---
doc-audience: human
status: validated
aliases:
  verification:
    - "the script \"{script}\" should no longer be offered when {persona} picks a script for an automation"
---

# Verification: An automation can no longer pick the script

A new automation, Add action, and a search for the script's exact name. Passes when Home Assistant says it found nothing for that name.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: scripts-not-offered
operations:
  - call:
      surface: web
      module: scripts
      verb: offered
    body:
      script: $SCRIPT
    assert:
      - expr: '.data.searched == true'
        check: the automation editor answered the search
      - expr: '.data.offered == false'
        check: the deleted script is not offered
```
