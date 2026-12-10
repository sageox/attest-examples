---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the room \"{room}\" first on the Overview"
---

# Verification: The room comes first

Opens the Overview afresh and reads the rooms on no floor in reading order.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: home-room-first
operations:
  - call:
      surface: web
      module: overview
      verb: roomFirst
    body:
      room: $ROOM
    assert:
      - expr: '.data.first == true'
        check: the Overview shows the rooms in the order the person chose
```
