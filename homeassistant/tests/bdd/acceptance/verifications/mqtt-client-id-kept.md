---
doc-audience: human
status: validated
aliases:
  verification:
    - "the MQTT connection should still call itself \"{client_id}\" after the restart"
---

# Verification: The MQTT client ID is kept

Opens MQTT page > Connection afresh and reads the client ID under "Other settings", then closes it without changing anything.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: mqtt-client-id-kept
operations:
  - call:
      surface: web
      module: mqtt
      verb: clientIdShown
    body:
      clientId: $CLIENT_ID
    assert:
      - expr: '.data.shown == true'
        check: the MQTT connection keeps the client ID Jordan gave it
```
