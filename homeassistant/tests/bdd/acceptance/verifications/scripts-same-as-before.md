---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the script \"{script}\" with its input, its variable and both steps exactly as before"
---

# Verification: The script looks exactly as before

Reads the visual editor (each field, and each step with the targets it names) and compares it with what it showed right after the script was saved.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: scripts-same-as-before
operations:
  - call:
      surface: web
      module: scripts
      verb: sameAsBefore
    assert:
      - expr: '.data.fieldsSame == true'
        check: the script still asks for its one input, unchanged
      - expr: '.data.stepsSame == true'
        check: the variable and both steps are still there, unchanged and in order
```
