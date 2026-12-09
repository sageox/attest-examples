---
doc-audience: human
status: validated
aliases:
  primary:
    - "Jordan asks Assist to open the plug \"{name}\""
---

# Business Action: Ask Assist to open the plug

Ask Assist to open the plug. Built for the docs scenarios in voice-presence.docs.feature.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: voice-presence-asks-to-open
operations:
  - call:
      surface: web
      module: voice-presence
      verb: asksToOpen
    body:
      name: $NAME
    assert:
      - expr: '.data.answered == true'
        check: Assist answered the request
```
