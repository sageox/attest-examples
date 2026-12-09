---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} moves that block to start at {to}"
---

# Business Action: Drag a schedule block

Opens the schedule's settings and drags its block along Monday's lane until it starts at the given time, the way frontend#53392 was reported.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: helpers-move-the-block
operations:
  - call:
      surface: web
      module: helpers
      verb: moveBlock
    body:
      to: $TO
    assert:
      - expr: '.data.moved == true'
        check: the block now starts at the new time
```
