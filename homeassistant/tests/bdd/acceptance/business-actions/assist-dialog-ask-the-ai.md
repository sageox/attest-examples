---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} asks the AI-powered assistant \"{sentence}\""
---

# Business Action: Ask an AI-powered assistant

Types the sentence into Assist and waits for the answer, with the time a small local
model on a shared CPU needs.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: assist-dialog-ask-the-ai
operations:
  - call:
      surface: web
      module: assist-dialog
      verb: askAi
    body:
      sentence: $SENTENCE
    assert:
      - expr: '.data.answered == true'
        check: Assist answered
```
