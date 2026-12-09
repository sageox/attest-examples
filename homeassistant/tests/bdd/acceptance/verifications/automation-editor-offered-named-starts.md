---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should be offered the starts named \"{first}\" and \"{second}\" to choose from, not made-up ones"
---

# Verification: The named starts are offered

The "Triggered by" condition lists each trigger with the name it was given. frontend#54721 listed only generated ids.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: automation-editor-offered-named-starts
operations:
  - call:
      surface: web
      module: automations
      verb: startsOffered
    body:
      first: $FIRST
      second: $SECOND
    assert:
      - expr: '.data.bothOffered == true'
        check: both starts are offered by their own names
      - expr: '.data.onlyThose == true'
        check: no made-up names are offered
```
