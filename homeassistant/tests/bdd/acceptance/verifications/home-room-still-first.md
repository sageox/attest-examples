---
doc-audience: human
status: validated
aliases:
  verification:
    - "the room \"{room}\" should still be first on the Overview after the reload"
---

# Verification: The room still comes first after the reload

Reads the rooms on the Overview as the reload left it.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: home-room-still-first
operations:
  - call:
      surface: web
      module: overview
      verb: roomFirst
    body:
      room: $ROOM
      fresh: false
    assert:
      - expr: '.data.first == true'
        check: the order was kept, not just shown until the next load
```
