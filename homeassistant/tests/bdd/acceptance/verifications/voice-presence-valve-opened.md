---
doc-audience: human
status: validated
aliases:
  verification:
    - "the plug \"{name}\" should now be a valve that Assist opened"
---

# Verification: The valve opened

The valve opened. Built for the docs scenarios in voice-presence.docs.feature.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: voice-presence-valve-opened
operations:
  - call:
      surface: web
      module: voice-presence
      verb: valveOpened
    body:
      name: $NAME
    assert:
      - expr: '.data.answered == true'
        check: Assist answered
      - expr: '.data.refused == false'
        check: Assist did not refuse
      - expr: '.data.opened == true'
        check: the valve is open in Home Assistant
```
