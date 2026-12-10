---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} picks \"{name}\" as the AI service for AI tasks and suggestions"
---

# Business Action: Choose the AI service for AI tasks and suggestions

Settings > System > AI > AI tasks: "Generate data", then Save. Uses the exact service
this scenario set up, per-run tag included.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: ai-pick-ai-service
operations:
  - call:
      surface: web
      module: ai
      verb: pickAiService
    body:
      name: $NAME
      created: $AI_SERVICE_CREATED
    assert:
      - expr: '.data.chosen == true'
        check: Home Assistant saved the choice
```
