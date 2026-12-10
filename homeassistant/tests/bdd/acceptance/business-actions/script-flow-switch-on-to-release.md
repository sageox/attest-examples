---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} lets the script carry on by switching the \"{switch}\" on"
---

# Business Action: Switch on the switch the script waits for

Switches the named switch on through Settings > Tools > Actions.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: script-flow-switch-on-to-release
operations:
  - call:
      surface: web
      module: script-flow
      verb: turnSwitchOn
    body:
      switch: $SWITCH
    assert:
      - expr: '.data.on == true'
        check: "the switch did not turn on, so the script stayed held"
```
