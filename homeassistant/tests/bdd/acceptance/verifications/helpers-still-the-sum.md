---
doc-audience: human
status: validated
aliases:
  verification:
    - "the helper \"{helper}\" should still equal the sum of the \"{first}\" and \"{second}\" sensors after the {when}"
---

# Verification: A sum group still equals its members

Reads the group and both members the way Home Assistant reports them, and compares the group with the sum to the precision the group shows.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: helpers-still-the-sum
operations:
  - call:
      surface: web
      module: helpers
      verb: sumOf
    body:
      helper: $HELPER
      first: $FIRST
      second: $SECOND
    assert:
      - expr: '.data.equal == true'
        check: the group still adds up its members
```
