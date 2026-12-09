---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} has the flag \"{flag}\" that is on between {lower} and {upper} on the reading \"{reading}\""
---

# Business Action: make band flag

Create helper > Threshold with both a lower and an upper limit.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: helper-math-make-band-flag
operations:
  - call:
      surface: web
      module: helper-math
      verb: makeThresholdFlag
    body:
      flag: $FLAG
      reading: $READING
      upper: $UPPER
      lower: $LOWER
      margin: "0"
    assert:
      - expr: '.data.created == true'
        check: "the flag never reported"
```
