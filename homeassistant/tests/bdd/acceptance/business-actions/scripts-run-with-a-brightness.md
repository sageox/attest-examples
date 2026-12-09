---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} runs the script \"{script}\" with a brightness of {value}"
---

# Business Action: Run a script with a value

Opens the script's own dialog, which asks for its input, types the value, and presses Run.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: scripts-run-with-a-brightness
operations:
  - call:
      surface: web
      module: scripts
      verb: runWithNumber
    body:
      script: $SCRIPT
      value: $VALUE
    assert:
      - expr: '.data.ran == true'
        check: the script was started with the value
```
