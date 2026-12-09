---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} turns off the automation in the automation list"
---

# Business Action: Turn an automation off in the list

Settings > Automations, finds the automation and flips its switch off.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: automations-list-turn-off-in-the-list
operations:
  - call:
      surface: web
      module: automations
      verb: setEnabledInList
    body:
      enabled: "no"
    assert:
      - expr: '.data.shownOn == false'
        check: the list shows the automation off
```
