---
doc-audience: human
status: validated
aliases:
  verification:
    - "the helper \"{helper}\" should keep growing while the power stays on"
---

# Verification: The integral grows

Reads the integral over REST until it has risen twice: energy keeps adding up while the power holds steady.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: helpers-keeps-growing
operations:
  - call:
      surface: web
      module: helpers
      verb: keepsGrowing
    body:
      helper: $HELPER
    assert:
      - expr: '.data.grew == true'
        check: the energy total rose, and rose again
```
