---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} changes the automation \"{automation}\" to turn on the \"{light}\" when either \"{first}\" or \"{second}\" turns on, if both are on"
---

# Business Action: Give the automation a trigger and a condition for each

Opens the automation and replaces it in YAML with the docs' pattern: a trigger for each change, a condition for each situation. Saves it.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: automation-behavior-change-to-both-triggers
operations:
  - call:
      surface: web
      module: automation-behavior
      verb: reshape
    body:
      automation: $AUTOMATION
      shape: "when-both"
      light: $LIGHT
      first: $FIRST
      second: $SECOND
    assert:
      - expr: '.data.hadChanges == true'
        check: the editor registered the change
      - expr: '.data.saved == true'
        check: Home Assistant saved the changed automation
```
