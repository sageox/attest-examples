---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} saves the automation, keeping the pasted name"
---

# Business Action: Save, keeping the pasted name

Presses Save and, if Home Assistant asks to confirm the name, accepts the one
it already shows. Fixed releases save without asking; the regressed release
(home-assistant/frontend#52987) shows the name dialog with its confirm button
disabled, which the first assertion names.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: save-keeping-the-pasted-name
operations:
  - call:
      surface: web
      module: automations
      verb: saveKeepingName
    assert:
      - expr: '.data.nameConfirmable != false'
        check: the pasted name could be confirmed; a disabled Rename button is regression frontend#52987
      - expr: '.data.saved == true'
        check: Home Assistant saved the automation
```
