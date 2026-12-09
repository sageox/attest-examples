---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} listens to the MQTT topic \"{topic}\" on the same page"
---

# Business Action: Listen to an MQTT topic

The MQTT page's "Listen to a topic" card: the topic, then Start listening.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: mqtt-listen
operations:
  - call:
      surface: web
      module: mqtt
      verb: listen
    body:
      topic: $TOPIC
    assert:
      - expr: '.data.listening == true'
        check: the page is listening to the topic
```
