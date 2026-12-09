---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} answers no to the blueprint's question \"{question}\""
---

# Business Action: Answer no to a yes/no question

Sets the switch on the blueprint form row headed by the question.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: blueprints-answer-no
operations:
  - call:
      surface: web
      module: automations
      verb: answerYesNo
    body:
      question: $QUESTION
      answer: no
    assert:
      - expr: '.data.answered == true'
        check: the switch reads no
```
