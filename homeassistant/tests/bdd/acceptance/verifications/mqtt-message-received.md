---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the MQTT message \"{payload}\" received on the topic \"{topic}\""
---

# Verification: A message received

The listen card shows a message with that payload, received on that topic.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: mqtt-message-received
operations:
  - call:
      surface: web
      module: mqtt
      verb: messageShown
    body:
      topic: $TOPIC
      payload: $PAYLOAD
    assert:
      - expr: '.data.shown == true'
        check: the message shows as received on the topic
```
