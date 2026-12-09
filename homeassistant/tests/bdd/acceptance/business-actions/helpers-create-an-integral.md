---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} creates an integral helper named \"{helper}\" from the \"{source}\" that integrates every {seconds} seconds"
---

# Business Action: An integral sensor

Helpers > Create helper > Integral sensor: the name, the input sensor, and the Max sub-interval in seconds, Submit, Finish.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: helpers-create-an-integral
operations:
  - call:
      surface: web
      module: helpers
      verb: createIntegral
    body:
      helper: $HELPER
      source: $SOURCE
      seconds: $SECONDS
    assert:
      - expr: '.data.created == true'
        check: Home Assistant created the integral
```
