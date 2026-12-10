---
doc-audience: human
status: validated
aliases:
  fast:
    - "Assist did not understand when {persona} said \"{sentence}\""
---

# Business Action: Assist did not understand a sentence

The person types the sentence into the Assist dialog and Assist answers with
an error (it could not act on it). Sets up what the debug view is then asked
to explain.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: voice-assistants-misunderstood
operations:
  - call:
      surface: web
      module: voice-assistants
      verb: misunderstood
    body:
      sentence: $SENTENCE
    assert:
      - expr: '.data.answered == true'
        check: Assist answered the sentence
      - expr: '.data.error == true'
        check: Assist could not act on the sentence
```
