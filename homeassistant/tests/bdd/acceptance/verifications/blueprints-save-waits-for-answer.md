---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should be asked the blueprint's question \"{question}\", and saving should wait for an answer"
---

# Verification: Saving waits for an answer

The question is shown; pressing Save makes Home Assistant name the missing input and leaves the change unsaved.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: blueprints-save-waits-for-answer
operations:
  - call:
      surface: web
      module: automations
      verb: saveWaitsForAnswer
    body:
      question: $QUESTION
    assert:
      - expr: '.data.asked == true'
        check: the form shows the question
      - expr: '.data.refused == true'
        check: Home Assistant named the missing answer
      - expr: '.data.stillUnsaved == true'
        check: the change is still unsaved
```
