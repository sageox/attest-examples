---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} picks \"{option}\" on the device's page"
---

# Business Action: Pick an option with the device's select control

On the open device page, opens the select control in its Controls card and picks the option, the way a person does it from the page itself.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: devices-pick-an-option
operations:
  - call:
      surface: web
      module: devices
      verb: pickOption
    body:
      option: $OPTION
    assert:
      - expr: '.data.picked == true'
        check: the option was picked from the device page
```
