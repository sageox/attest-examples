---
doc-audience: human
status: validated
aliases:
  fast:
    - "an update is waiting to be installed"
---

# Business Action: An update is waiting

The demo's "Demo Living Room Bulb Update"; a skip an earlier run left on it is cleared first.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: updates-an-update-is-waiting
operations:
  - call:
      surface: web
      module: updates
      verb: waitingToSkip
    assert:
      - expr: '.data.waiting == true'
        check: the update is waiting to be installed
```
