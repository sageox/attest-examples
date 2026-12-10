---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} fires an event named \"{event}\""
---

# Business Action: Fire an event

Tools > Events > Fire event, with a per-run marker in its data so this run recognizes its own event.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: tools-fire-an-event
operations:
  - call:
      surface: web
      module: tools
      verb: fireEvent
    body:
      event: $EVENT
    assert:
      - expr: '.data.fired == true'
        check: Fire event was pressed
```
