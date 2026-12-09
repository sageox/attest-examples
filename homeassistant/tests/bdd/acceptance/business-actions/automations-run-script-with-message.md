---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} runs the script with the message \"{message}\""
---

# Business Action: Run the script with a message

Opens the script's own dialog, which asks for its fields, types the message (tagged per run) and presses Run.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: automations-run-script-with-message
operations:
  - call:
      surface: web
      module: automations
      verb: runScriptWith
    body:
      message: $MESSAGE
    assert:
      - expr: '.data.ran == true'
        check: Run was pressed with the message
```
