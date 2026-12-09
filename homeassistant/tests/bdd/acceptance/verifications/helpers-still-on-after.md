---
doc-audience: human
status: validated
aliases:
  verification:
    - "the helper \"{helper}\" should still be on after the {when}"
---

# Verification: A toggle helper is still on after a reload or restart

Reads the toggle the way Home Assistant reports it, by its exact name.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: helpers-still-on-after
operations:
  - call:
      surface: web
      module: helpers
      verb: state
    body:
      helper: $HELPER
      state: on
    assert:
      - expr: '.data.found == true'
        check: exactly one helper in Home Assistant has that name
      - expr: '.data.matches == true'
        check: the toggle is still on
```
