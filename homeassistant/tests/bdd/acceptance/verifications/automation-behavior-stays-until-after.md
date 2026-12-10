---
doc-audience: human
status: validated
aliases:
  verification:
    - "the \"{helper}\" should stay {state} until {seconds} seconds after \"{trigger}\" last switched on"
---

# Verification: It stays as it is past the time it was due

Watches Home Assistant's record of it until the given seconds after the trigger last switched on; any change fails.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: automation-behavior-stays-until-after
operations:
  - call:
      surface: web
      module: automation-behavior
      verb: staysFor
    body:
      helper: $HELPER
      state: $STATE
      seconds: $SECONDS
      trigger: $TRIGGER
    assert:
      - expr: '.data.stayed == true'
        check: it stayed that way past the time the automation would have changed it
```
