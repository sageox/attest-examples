---
doc-audience: human
status: validated
aliases:
  verification:
    - "the script \"{script}\" should still be in the script list after the {when}"
---

# Verification: The script is still listed after a reload or restart

Reads the script list the page shows when it is the script list (after a reload of it), or opens it (after a restart), and searches for the script's exact name.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: scripts-still-listed-after
operations:
  - call:
      surface: web
      module: scripts
      verb: stillListed
    body:
      script: $SCRIPT
    assert:
      - expr: '.data.listed == true'
        check: the script is still listed
```
