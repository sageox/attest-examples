---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} opens the conversation where \"{sentence}\" was said"
---

# Business Action: Open that conversation in the debug view

Shows the run where the sentence was said (stepping back to it if another is
on screen), so the next step can read how Assist handled it.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: voice-assistants-open-that-run
operations:
  - call:
      surface: web
      module: voice-assistants
      verb: openRun
    body:
      sentence: $SENTENCE
    assert:
      - expr: '.data.shown == true'
        check: that conversation is on screen in the debug view
```
