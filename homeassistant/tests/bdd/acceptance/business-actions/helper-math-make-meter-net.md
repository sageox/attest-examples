---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} has a daily meter \"{meter}\" on the reading \"{reading}\" that counts a drop as negative consumption"
---

# Business Action: make meter net

Net consumption on.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: helper-math-make-meter-net
operations:
  - call:
      surface: web
      module: helper-math
      verb: makeMeter
    body:
      meter: $METER
      reading: $READING
      tariffs: ""
      kind: "net"
    assert:
      - expr: '.data.created == true'
        check: "the meter was not created"
```
