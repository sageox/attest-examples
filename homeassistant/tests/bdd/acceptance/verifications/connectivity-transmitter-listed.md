---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the infrared transmitter that serves the \"{tv}\""
---

# Verification: The transmitter that serves the TV is listed

The panel lists the blaster, and its type says it transmits.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: connectivity-transmitter-listed
operations:
  - call:
      surface: web
      module: connectivity
      verb: transmitterListed
    body:
      tv: $TV
    assert:
      - expr: '.data.listed == true'
        check: the blaster that serves the TV is listed
      - expr: '.data.saysTransmitter == true'
        check: the panel says the blaster transmits infrared
```
