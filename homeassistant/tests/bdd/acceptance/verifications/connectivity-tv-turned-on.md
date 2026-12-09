---
doc-audience: human
status: validated
aliases:
  verification:
    - "the \"{tv}\" should turn on"
---

# Verification: The TV turned on

The TV itself (the mock), which turns on when the transmitter sends it the power code.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: connectivity-tv-turned-on
operations:
  - call:
      surface: web
      module: connectivity
      verb: tvIsOn
    body:
      tv: $TV
    assert:
      - expr: '.data.on == true'
        check: the TV turned on
```
