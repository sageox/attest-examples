---
doc-audience: human
status: validated
aliases:
  fast:
    - "a Tasmota plug on the home network announces itself to Home Assistant"
---

# Business Action: A Tasmota plug announces itself

The plug's discovery message on the broker (tasmota/discovery/<mac>/config), sent from the MQTT page's publish card as the plug would send it, not kept by the broker. A Tasmota left set up by an earlier run is removed first: Home Assistant allows one.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: integrations-tasmota-announces
operations:
  - call:
      surface: web
      module: integrations
      verb: tasmotaAnnounces
    assert:
      - expr: '.data.discovered == true'
        check: Home Assistant offers the plug for setup
```
