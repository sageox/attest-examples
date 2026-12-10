---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the rooms \"{first}\", \"{second}\" and \"{third}\" on the Overview"
---

# Verification: The rooms are on the Overview

The Overview lays out a card for every room of the home, without the owner building anything.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: home-rooms-shown
operations:
  - call:
      surface: web
      module: overview
      verb: roomsShown
    body:
      rooms:
        - $FIRST
        - $SECOND
        - $THIRD
    assert:
      - expr: '.data.allShown == true'
        check: every room of the home has its card on the Overview
```
