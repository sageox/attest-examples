---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the event \"{event}\" in the events heard"
---

# Verification: The event arrived

The event this run fired shows up under the events heard, with its type.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: tools-event-heard
operations:
  - call:
      surface: web
      module: tools
      verb: eventHeard
    body:
      event: $EVENT
    assert:
      - expr: '.data.heard == true'
        check: the fired event arrived while Tools was listening
      - expr: '.data.type == true'
        check: it arrived as that event type
```
