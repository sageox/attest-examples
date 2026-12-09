---
doc-audience: human
status: validated
aliases:
  verification:
    - "the template switch \"{helper}\" should be {state} in Home Assistant"
---

# Verification: A template switch's state in Home Assistant

Reads the switch (the switch, not the light of the same name) the way Home Assistant reports it, waiting up to 10 s.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: helpers-template-switch-state
operations:
  - call:
      surface: web
      module: helpers
      verb: switchIs
    body:
      helper: $HELPER
      state: $STATE
    assert:
      - expr: '.data.found == true'
        check: exactly one switch has that name
      - expr: '.data.matches == true'
        check: Home Assistant reports the switch in the expected state
```
