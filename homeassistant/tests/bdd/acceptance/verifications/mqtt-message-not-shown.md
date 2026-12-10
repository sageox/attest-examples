---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should not see the MQTT message \"{payload}\" on the MQTT page"
---

# Verification: A message never shown

Watches the listen card for five seconds: no message with that payload appears.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: mqtt-message-not-shown
operations:
  - call:
      surface: web
      module: mqtt
      verb: messageNeverShown
    body:
      payload: $PAYLOAD
    assert:
      - expr: '.data.neverShown == true'
        check: the message did not show once listening had stopped
```
