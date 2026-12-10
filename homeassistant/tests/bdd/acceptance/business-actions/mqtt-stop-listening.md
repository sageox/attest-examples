---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} stops listening to the MQTT topic \"{topic}\""
---

# Business Action: Stop listening

The listen card's Stop listening.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: mqtt-stop-listening
operations:
  - call:
      surface: web
      module: mqtt
      verb: stopListening
    assert:
      - expr: '.data.stopped == true'
        check: the page stopped listening
```
