---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} has set up an AI service named \"{name}\""
---

# Business Action: The household has an AI service

Adds the household's local AI (Ollama, a mock peer beside Home Assistant) if this
instance lacks it, then an AI task on it with this name plus a per-run tag, using the
suite's model.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: ai-has-set-up-ai-service
operations:
  - call:
      surface: web
      module: ai
      verb: setUpAiService
    body:
      name: $NAME
    assert:
      - expr: '.data.ollama == true'
        check: the local AI service is set up in Home Assistant
      - expr: '.data.added == true'
        check: the AI service with this name is ready to choose
    exports:
      AI_SERVICE_CREATED: .data.name
```
