---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see that the automation now asks the blueprint's new question \"{question}\""
---

# Verification: The automation uses the updated blueprint

Reopens the automation made from the blueprint; its form shows the question the update added.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: blueprints-automation-asks-new-question
operations:
  - call:
      surface: web
      module: automations
      verb: automationAsks
    body:
      question: $QUESTION
    assert:
      - expr: '.data.asked == true'
        check: the form shows the new question
```
