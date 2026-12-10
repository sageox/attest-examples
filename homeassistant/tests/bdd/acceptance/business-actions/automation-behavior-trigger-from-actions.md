---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} triggers the automation \"{automation}\" from the Actions tool without skipping its conditions"
---

# Business Action: Trigger an automation from the Actions tool

Tools > Actions: **Automation: Trigger** with **Skip conditions** off.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: automation-behavior-trigger-from-actions
operations:
  - call:
      surface: web
      module: automation-behavior
      verb: triggerFromActions
    body:
      automation: $AUTOMATION
    assert:
      - expr: '.data.ran == true'
        check: Home Assistant ran the automation and its run shows in its traces
```
