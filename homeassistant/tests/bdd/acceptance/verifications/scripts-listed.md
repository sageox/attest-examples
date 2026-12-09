---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the script \"{script}\" in the script list"
---

# Verification: The script is in the script list

Opens Scripts fresh and searches for the script's exact name (with this run's
tag), the way an owner with many scripts finds one.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: scripts-listed
operations:
  - call:
      surface: web
      module: scripts
      verb: isListed
    body:
      script: $SCRIPT
    assert:
      - expr: '.data.listed == true'
        check: the script is listed under its name
```
