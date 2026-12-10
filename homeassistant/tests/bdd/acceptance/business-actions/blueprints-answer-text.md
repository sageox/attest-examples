---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} answers \"{answer}\" to the blueprint's question \"{question}\""
---

# Business Action: Answer a text question

Types the answer into the blueprint form row headed by the question.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: blueprints-answer-text
operations:
  - call:
      surface: web
      module: automations
      verb: answerText
    body:
      question: $QUESTION
      answer: $ANSWER
    assert:
      - expr: '.data.answered == true'
        check: the answer was typed
```
