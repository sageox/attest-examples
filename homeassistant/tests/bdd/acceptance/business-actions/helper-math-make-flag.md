---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} has the flag \"{flag}\" that turns on above {upper} with a margin of {margin} on the reading \"{reading}\""
---

# Business Action: make flag

Create helper > Threshold with an upper limit and a hysteresis.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: helper-math-make-flag
operations:
  - call:
      surface: web
      module: helper-math
      verb: makeThresholdFlag
    body:
      flag: $FLAG
      reading: $READING
      upper: $UPPER
      margin: $MARGIN
    assert:
      - expr: '.data.created == true'
        check: "the flag never reported"
```
