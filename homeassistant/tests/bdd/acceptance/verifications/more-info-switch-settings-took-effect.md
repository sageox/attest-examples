---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the switch \"{switch_name}\" with its new icon in the room \"{room}\""
---

# Verification: The new name, icon and room were kept

Home Assistant holds the new name, the icon picked and the room, and Settings > Entities lists the switch under the new name in that room (saving a helper's settings closes its details).

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: more-info-switch-settings-took-effect
operations:
  - call:
      surface: web
      module: more-info
      verb: settingsTookEffect
    body:
      name: $SWITCH_NAME
      room: $ROOM
    assert:
      - expr: '.data.found == true'
        check: a switch has the new name
      - expr: '.data.iconKept == true'
        check: the switch kept the icon picked before the voice assistants visit
      - expr: '.data.inRoom == true'
        check: the switch is in the new room
      - expr: '.data.listed == true'
        check: Settings > Entities lists the switch under its new name, in the new room
```
