---
doc-audience: human
status: validated
aliases:
  verification:
    - "the helper \"{helper}\" should no longer exist in Home Assistant"
---

# Verification: The helper no longer exists

Home Assistant reports no entity by the helper's exact name.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: helpers-gone
operations:
  - call:
      surface: web
      module: helpers
      verb: gone
    body:
      helper: $HELPER
    assert:
      - expr: '.data.gone == true'
        check: Home Assistant no longer has the helper
```
