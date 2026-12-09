---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should not be asked the blueprint's question \"{question}\""
---

# Verification: A question is not asked

Reads the questions the blueprint form shows right now.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: blueprints-question-not-asked
operations:
  - call:
      surface: web
      module: automations
      verb: blueprintAsks
    body:
      question: $QUESTION
    assert:
      - expr: '.data.asked == false'
        check: the form does not show the question
```
