---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} reconfigures the MQTT connection to call itself \"{client_id}\" at the broker"
---

# Business Action: Change the MQTT connection's client ID

MQTT page > Connection: the broker settings, "Other settings" opened, the client ID typed, then Submit.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: mqtt-reconfigure-client-id
operations:
  - call:
      surface: web
      module: mqtt
      verb: reconfigureClientId
    body:
      clientId: $CLIENT_ID
    assert:
      - expr: '.data.saved == true'
        check: Home Assistant saved the new broker settings
```
