---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} adds an MQTT device named \"{device}\" with a switch on the topic \"{topic}\" from the MQTT integration"
---

# Business Action: Add an MQTT device by hand

Settings > Devices & services > MQTT > "Add MQTT device": the device's name, a Switch with no name of its own (the device's main feature), its command topic (the state topic with /set for /state) and the state topic, then Finish. An earlier run's device of the same name is deleted first. Notes whether any step asked for the broker's details.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: mqtt-add-device-by-hand
operations:
  - call:
      surface: web
      module: mqtt
      verb: addManualDevice
    body:
      device: $DEVICE
      topic: $TOPIC
    assert:
      - expr: '.data.created == true'
        check: Home Assistant set up the MQTT device
```
