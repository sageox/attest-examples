---
doc-audience: human
status: validated
aliases:
  primary:
    - "Jordan switches off the lamps \"{first}\" and \"{second}\""
---

# Business Action: Switch both lamps off

Switch both lamps off. Built for the docs scenarios in voice-presence.docs.feature.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: voice-presence-lamps-off
operations:
  - call:
      surface: web
      module: voice-presence
      verb: lampsOff
    body:
      first: $FIRST
      second: $SECOND
    assert:
      - expr: '.data.off == true'
        check: both lamps are off
```
