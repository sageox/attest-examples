---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} enables the automation \"{automation}\" from its editor"
---

# Business Action: Enable an automation

The editor's Menu > **Enable**.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: automation-behavior-enable
operations:
  - call:
      surface: web
      module: automation-behavior
      verb: setEnabled
    body:
      automation: $AUTOMATION
      enabled: "yes"
    assert:
      - expr: '.data.done == true'
        check: Home Assistant reports the automation on
```
