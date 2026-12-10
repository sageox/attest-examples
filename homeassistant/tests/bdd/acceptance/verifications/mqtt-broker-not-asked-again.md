---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should not be asked for the MQTT broker details again"
---

# Verification: No broker details asked for

No step of adding the device asked for the broker's address, port or credentials: the device was added under the existing connection.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: mqtt-broker-not-asked-again
operations:
  - call:
      surface: web
      module: mqtt
      verb: brokerNotAskedAgain
    assert:
      - expr: '.data.notAsked == true'
        check: adding the device never asked for the broker details
```
