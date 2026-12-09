---
doc-audience: human
status: validated
aliases:
  fast:
    - "the automation \"{automation_name}\" turned on the \"{device}\" after the \"{trigger}\" opened"
---

# Business Action: An automation switched something on when a window opened

Starts the device off (noting the time), writes and saves an automation (tagged per run) that switches it on when the window opens, then opens the window from its details and waits for the device to come on.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: logbook-automation-reacted-to-opening
operations:
  - call:
      surface: web
      module: logbook
      verb: startFromOff
    body:
      device: $DEVICE
    assert:
      - expr: '.data.off == true'
        check: the device starts off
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
      module: logbook
      verb: pasteOnWhenOpened
    body:
      name: $AUTOMATION_NAME
      device: $DEVICE
      trigger: $TRIGGER
    assert:
      - expr: '.data.pasted == true'
        check: the editor took the automation
  - call:
      surface: web
      module: automations
      verb: saveKeepingName
    assert:
      - expr: '.data.saved == true'
        check: Home Assistant saved the automation
  - call:
      surface: web
      module: logbook
      verb: openCoverFromClosed
    body:
      cover: $TRIGGER
    assert:
      - expr: '.data.opened == true'
        check: the window opened
  - call:
      surface: web
      module: logbook
      verb: untilDeviceIs
    body:
      device: $DEVICE
      state: on
    assert:
      - expr: '.data.reached == true'
        check: the automation switched the device on
```
