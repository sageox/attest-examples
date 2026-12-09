---
doc-audience: human
status: draft
aliases:
  primary:
    - "{persona} restarts Home Assistant, reading what the restart will interrupt"
---

# Business Action: Restart, reading what it interrupts

The restart menu > Restart Home Assistant: before confirming, the
confirmation says which automations and scripts are running and will be
interrupted. Then Restart: Home Assistant goes and comes back.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: config-access-restart-reading-interruptions
operations:
  - call:
      surface: web
      module: config-access
      verb: restartReadingInterruptions
    assert:
      - expr: '.data.wentAway == true'
        check: "Home Assistant went down: the fixed file let it restart"
      - expr: '.data.cameBack == true'
        check: "Home Assistant came back"
```
