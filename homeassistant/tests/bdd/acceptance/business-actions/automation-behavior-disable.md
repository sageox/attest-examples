---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} disables the automation \"{automation}\" from its editor"
---

# Business Action: Disable an automation

The editor's Menu > **Disable**.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: automation-behavior-disable
operations:
  - call:
      surface: web
      module: automation-behavior
      verb: setEnabled
    body:
      automation: $AUTOMATION
      enabled: "no"
    assert:
      - expr: '.data.done == true'
        check: Home Assistant reports the automation off
```
