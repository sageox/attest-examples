---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has an automation named \"{automation_name}\" that starts on a press of the \"{button}\" button named \"{button_id}\" or at sunset named \"{sunset_id}\", first asks the thermostat for a temperature it cannot reach, then turns on the \"{device}\" only when started by \"{chosen_id}\""
---

# Business Action: Have an automation that branches on what started it

Two triggers, each given a name (its trigger id). The first step asks the demo thermostat for 1000 °C, which Home Assistant refuses when it runs; the second, inside an If whose "Triggered by" condition picks one trigger, turns the device on.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: automation-editor-have-a-branching-automation
operations:
  - call:
      surface: web
      module: automations
      verb: createNew
    assert:
      - expr: '.data.editing == true'
        check: the empty automation editor opened
  - call:
      surface: web
      module: automations
      verb: switchToYaml
    assert:
      - expr: '.data.yaml == true'
        check: the YAML editor is showing
  - call:
      surface: web
      module: automations
      verb: pasteAutomation
    body:
      name: $AUTOMATION_NAME
      start: "button-or-sunset"
      button: $BUTTON
      buttonId: $BUTTON_ID
      sunsetId: $SUNSET_ID
      failFirst: "yes"
      does: "turn on"
      device: $DEVICE
      onlyWhenStartedBy: $CHOSEN_ID
    assert:
      - expr: '.data.pasted == true'
        check: the editor accepted the automation
  - call:
      surface: web
      module: automations
      verb: saveKeepingName
    assert:
      - expr: '.data.saved == true'
        check: Home Assistant saved the automation
```
