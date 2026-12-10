---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the AI-powered assistant's answer"
---

# Verification: The AI-powered assistant's answer

The last message is an answer, not an error, and the dialog still talks through the
assistant this scenario set up.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: assist-dialog-ai-answered
operations:
  - call:
      surface: web
      module: assist-dialog
      verb: aiAnswered
    body:
      created: $ASSISTANT_CREATED
    assert:
      - expr: '.data.answered == true'
        check: Assist gave an answer, not an error
      - expr: '.data.byThatAssistant == true'
        check: the answer came from the AI-powered assistant
```
