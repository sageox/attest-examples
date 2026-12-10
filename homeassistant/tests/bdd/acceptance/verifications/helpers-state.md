---
doc-audience: human
status: validated
aliases:
  verification:
    - "the helper \"{helper}\" should be {state} in Home Assistant"
---

# Verification: A helper's state in Home Assistant

Reads the helper the way Home Assistant reports it (its REST state, read-only), by its exact name with this run's tag, waiting up to 10 s for the state to match. A number compares as a number ("-5" matches "-5.0"); anything else ignores case.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: helpers-state
operations:
  - call:
      surface: web
      module: helpers
      verb: state
    body:
      helper: $HELPER
      state: $STATE
    assert:
      - expr: '.data.found == true'
        check: exactly one helper in Home Assistant has that name
      - expr: '.data.matches == true'
        check: Home Assistant reports the helper in the expected state
```
