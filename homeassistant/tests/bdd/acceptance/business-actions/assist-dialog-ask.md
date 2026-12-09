---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} asks Assist to \"{sentence}\""
    - "{persona} asks Assist \"{sentence}\""
---

# Business Action: Ask Assist

Opens the Assist dialog from the Overview's toolbar (unless it is already
open), types the sentence, sends it, and waits until Home Assistant has
answered. The answer is judged by a later step. Text only: the session browser
has no microphone.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: assist-dialog-ask
operations:
  - call:
      surface: web
      module: assist-dialog
      verb: ask
    body:
      sentence: $SENTENCE
    assert:
      - expr: '.data.answered == true'
        check: Assist answered the sentence
```
