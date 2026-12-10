---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} opens Assist and switches to the assistant \"{assistant}\""
---

# Business Action: Open Assist and switch to another assistant

Opens the Assist dialog and picks the assistant from the menu in its title.
Uses the exact assistant this scenario set up, per-run tag included, so an
assistant an earlier run left behind is never the one chosen. Passes once the
dialog shows the new assistant's name and greeting.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: assist-dialog-switch-assistant
operations:
  - call:
      surface: web
      module: assist-dialog
      verb: switchAssistant
    body:
      assistant: $ASSISTANT
      created: $ASSISTANT_CREATED
    assert:
      - expr: '.data.switched == true'
        check: Assist now talks through the chosen assistant
```
