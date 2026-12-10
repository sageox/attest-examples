---
doc-audience: human
status: validated
aliases:
  verification:
    - "the helper \"{helper}\" should equal the sum of the power sensors \"{first}\" and \"{second}\" in Home Assistant"
---

# Verification: The group sums the sensors

The group's state against the two sensors', read together over REST.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: helpers-power-sum
operations:
  - call:
      surface: web
      module: helpers
      verb: powerSum
    body:
      helper: $HELPER
      first: $FIRST
      second: $SECOND
    assert:
      - expr: '.data.matches == true'
        check: the group reports the sum of its two members
```
