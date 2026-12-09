---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should not see the script \"{script}\" in the script list"
---

# Verification: The script is not in the script list

Opens Scripts fresh and searches for the name. For a renamed script, the name
it had before. Passes when no row with that exact name shows up.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: scripts-not-listed
operations:
  - call:
      surface: web
      module: scripts
      verb: isNotListed
    body:
      script: $SCRIPT
    assert:
      - expr: '.data.listed == false'
        check: no script by that name is listed
```
