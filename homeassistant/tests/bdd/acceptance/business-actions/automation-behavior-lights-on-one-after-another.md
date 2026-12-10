---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} turns on the \"{first}\", the \"{second}\" and the \"{third}\" one after another with real commands"
---

# Business Action: Turn three lights on, one after another

Tools > Actions: **Light: Turn on** for each light in turn, each waited for. The state each had before this scenario first touched it is kept.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: automation-behavior-lights-on-one-after-another
operations:
  - call:
      surface: web
      module: automation-behavior
      verb: commandLights
    body:
      first: $FIRST
      second: $SECOND
      third: $THIRD
      state: "on"
    assert:
      - expr: '.data.done == true'
        check: every light came on
```
