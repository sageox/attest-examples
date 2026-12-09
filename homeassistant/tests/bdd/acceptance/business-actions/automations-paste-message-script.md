---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} pastes a script named \"{script_name}\" that asks for a message and shows it on the \"{display}\" display"
---

# Business Action: Paste a script that asks for a message

Switches the script editor to YAML and pastes a script with one required "Message" field whose step puts the message on the named text display.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: automations-paste-message-script
operations:
  - call:
      surface: web
      module: automations
      verb: pasteMessageScript
    body:
      name: $SCRIPT_NAME
      display: $DISPLAY
    assert:
      - expr: '.data.pasted == true'
        check: the editor accepted the pasted YAML
```
