---
doc-audience: human
status: validated
aliases:
  primary:
    - "the MQTT topic \"{topic}\" reports \"{payload}\""
---

# Business Action: A message on an MQTT topic

A message as the device would send it (not retained), from the MQTT page's publish card.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: mqtt-topic-reports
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
