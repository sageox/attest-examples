---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see \"{meter}\" among the grid sources in the energy settings, with nothing reported about it"
---

# Verification: The meter is accepted

The grid lists the meter, and the energy settings report nothing about it (they are reopened until the recorder has made its statistics, which it does every five minutes).

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: energy-meter-accepted
operations:
  - call:
      surface: web
      module: energy
      verb: meterAccepted
    body:
      meter: $METER
    assert:
      - expr: '.data.listed == true'
        check: the grid lists the meter
      - expr: '.data.clean == true'
        check: nothing is reported about the meter any more
```
