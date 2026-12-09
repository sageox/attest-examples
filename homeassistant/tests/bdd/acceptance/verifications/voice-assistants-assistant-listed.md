---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the assistant \"{assistant}\" in the list of assistants"
    - "the assistant \"{assistant}\" should still be listed after the reload"
---

# Verification: The assistant is listed

The assistant this scenario created, under its exact name, is in the list
under Settings > Voice assistants. Reads the screen as it is, without
navigating, so it can follow a reload.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: voice-assistants-assistant-listed
operations:
  - call:
      surface: web
      module: voice-assistants
      verb: assistantListed
    body:
      assistant: $ASSISTANT
      created: $ASSISTANT_CREATED
    assert:
      - expr: '.data.listed == true'
        check: the assistant is in the list of assistants
```
