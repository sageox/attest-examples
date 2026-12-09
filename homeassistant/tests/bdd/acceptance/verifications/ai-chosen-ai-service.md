---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see \"{name}\" as the chosen AI service"
    - "the chosen AI service should still be \"{name}\" after the reload"
---

# Verification: The chosen AI service is showing

The AI tasks card shows the service as chosen for "Generate data".

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: ai-chosen-ai-service
operations:
  - call:
      surface: web
      module: ai
      verb: chosenAiService
    body:
      name: $NAME
      created: $AI_SERVICE_CREATED
    assert:
      - expr: '.data.chosen == true'
        check: the AI tasks card shows this service as chosen
```
