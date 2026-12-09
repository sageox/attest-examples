---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} starts listening to events named \"{event}\""
---

# Business Action: Listen for events

Tools > Events > Listen to events.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: tools-listen-for-events
operations:
  - call:
      surface: web
      module: tools
      verb: listenForEvents
    body:
      event: $EVENT
    assert:
      - expr: '.data.listening == true'
        check: Tools is listening for that event
```
