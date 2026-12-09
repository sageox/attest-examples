---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has closed the \"{cover}\""
---

# Business Action: Close a cover

Opens the cover's own dialog and closes it if it is open.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: automations-close-a-cover
operations:
  - call:
      surface: web
      module: automations
      verb: setCover
    body:
      cover: $COVER
      open: "no"
    assert:
      - expr: '.data.done == true'
        check: the cover shows Closed before the scenario goes on
```
