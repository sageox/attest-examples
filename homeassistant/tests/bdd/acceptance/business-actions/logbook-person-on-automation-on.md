---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} turned on the switch \"{first}\" and the automation \"{automation_name}\" turned on the switch \"{second}\""
---

# Business Action: One switch on by the owner, another by an automation

The first switch already exists (made by an earlier step); the second is a switch of this run's own (a Toggle helper, tagged per run). Notes Home Assistant's time, switches the first on from its details, then writes an automation (in YAML, tagged per run) that switches the second on, saves it and runs it.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: logbook-person-on-automation-on
operations:
  - call:
      surface: web
      module: more-info
      verb: createPlainToggle
    body:
      name: $SECOND
    assert:
      - expr: '.data.created == true'
        check: Home Assistant made the second switch
  - call:
      surface: web
      module: logbook
      verb: startFromOff
    body:
      device: $FIRST
    assert:
      - expr: '.data.off == true'
        check: the first switch starts off
  - call:
      surface: web
      module: logbook
      verb: switchOnInDetails
    body:
      device: $FIRST
    assert:
      - expr: '.data.on == true'
        check: the owner switched the first switch on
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
      verb: pasteSwitchOn
    body:
      name: $AUTOMATION_NAME
      device: $SECOND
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
      module: automations
      verb: run
    assert:
      - expr: '.data.started == true'
        check: the automation was run
  - call:
      surface: web
      module: logbook
      verb: untilDeviceIs
    body:
      device: $SECOND
      state: on
    assert:
      - expr: '.data.reached == true'
        check: the automation switched the second switch on
```
