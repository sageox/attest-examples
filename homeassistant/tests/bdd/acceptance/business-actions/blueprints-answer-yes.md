---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} answers yes to the blueprint's question \"{question}\""
---

# Business Action: Answer yes to a yes/no question

Sets the switch on the blueprint form row headed by the question.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: blueprints-answer-yes
operations:
  - call:
      surface: web
      module: automations
      verb: answerYesNo
    body:
      question: $QUESTION
      answer: yes
    assert:
      - expr: '.data.answered == true'
        check: the switch reads yes
```
