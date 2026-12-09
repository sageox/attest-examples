---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} publishes \"{payload}\" to the MQTT topic \"{topic}\""
---

# Business Action: Publish a message over MQTT

The MQTT page's publish card: the topic, the payload, Retain off, then Publish.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: mqtt-publish
operations:
  - call:
      surface: web
      module: mqtt
      verb: publish
    body:
      topic: $TOPIC
      payload: $PAYLOAD
    assert:
      - expr: '.data.published == true'
        check: the message was published
```
