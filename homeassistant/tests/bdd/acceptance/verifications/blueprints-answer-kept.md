---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see, after reopening the automation, that the blueprint's question \"{question}\" is answered \"{answer}\""
---

# Verification: The answer is kept

Reopens the saved automation and reads the answer its form shows.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: blueprints-answer-kept
operations:
  - call:
      surface: web
      module: automations
      verb: blueprintAnswerKept
    body:
      question: $QUESTION
      answer: $ANSWER
    assert:
      - expr: '.data.answerKept == true'
        check: the form shows the saved answer
```
