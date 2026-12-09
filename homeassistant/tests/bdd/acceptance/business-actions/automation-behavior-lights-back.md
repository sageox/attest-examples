---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} puts the \"{first}\", the \"{second}\" and the \"{third}\" back the way they were"
---

# Business Action: Put three lights back the way they were

Real commands from Tools > Actions put each light back on or off as it was before this scenario first changed it; the next scenario on this Home Assistant starts from there.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: automation-behavior-lights-back
operations:
  - call:
      surface: web
      module: automation-behavior
      verb: lightsBack
    body:
      first: $FIRST
      second: $SECOND
      third: $THIRD
    assert:
      - expr: '.data.done == true'
        check: every light is back the way it was
```
