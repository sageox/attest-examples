---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} turns on the automation in the automation list"
---

# Business Action: Turn an automation on in the list

Settings > Automations, finds the automation and flips its switch on.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: automations-list-turn-on-in-the-list
operations:
  - call:
      surface: web
      module: automations
      verb: setEnabledInList
    body:
      enabled: "yes"
    assert:
      - expr: '.data.shownOn == true'
        check: the list shows the automation on
```
