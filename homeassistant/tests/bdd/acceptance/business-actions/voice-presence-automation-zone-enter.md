---
doc-audience: human
status: validated
aliases:
  primary:
    - "Jordan has an automation named \"{automation}\" that runs when the GPS tracker \"{tracker}\" enters the zone \"{zone}\""
---

# Business Action: An automation on a zone being entered

An automation on a zone being entered. Built for the docs scenarios in voice-presence.docs.feature.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: voice-presence-automation-zone-enter
operations:
  - call:
      surface: web
      module: voice-presence
      verb: automationOnZoneEnter
    body:
      automation: $AUTOMATION
      tracker: $TRACKER
      zone: $ZONE
    assert:
      - expr: '.data.saved == true'
        check: the automation was saved
```
