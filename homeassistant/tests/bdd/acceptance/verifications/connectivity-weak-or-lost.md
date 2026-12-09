---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see which devices have a weak or lost connection"
---

# Verification: The map shows weak and lost connections

A weak link is drawn thinnest; a device that stopped answering is marked dead.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: connectivity-weak-or-lost
operations:
  - call:
      surface: web
      module: connectivity
      verb: weakOrLost
    assert:
      - expr: '.data.someWeak == true'
        check: a device with a weak link is shown as such
      - expr: '.data.someLost == true'
        check: a device that is out of reach is shown as lost
```
