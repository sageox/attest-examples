---
doc-audience: human
status: validated
aliases:
  verification:
    - "the \"{helper}\" should stay {state} for {seconds} seconds"
---

# Verification: It stays as it is

Watches Home Assistant's record of it for the whole window; any change fails.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: automation-behavior-stays-for
operations:
  - call:
      surface: web
      module: automation-behavior
      verb: staysFor
    body:
      helper: $HELPER
      state: $STATE
      seconds: $SECONDS
    assert:
      - expr: '.data.stayed == true'
        check: it stayed that way for the whole time
```
