---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} opens AI in Settings"
---

# Business Action: Open AI in Settings

Settings > System > AI: the AI service Home Assistant uses and the Model
Context Protocol server.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: ai-open
operations:
  - call:
      surface: web
      module: ai
      verb: open
    assert:
      - expr: '.data.opened == true'
        check: AI settings opened
```
