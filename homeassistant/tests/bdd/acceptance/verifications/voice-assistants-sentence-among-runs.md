---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the sentence \"{sentence}\" among the recent conversations"
---

# Verification: The sentence is among the recent conversations

Steps back through the debug view's recent runs with its Older run arrow until
the run where the sentence was said is on screen. The view keeps an
assistant's latest runs, so the search is bounded.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: voice-assistants-sentence-among-runs
operations:
  - call:
      surface: web
      module: voice-assistants
      verb: findRun
    body:
      sentence: $SENTENCE
    assert:
      - expr: '.data.found == true'
        check: the sentence is among the assistant's recent conversations in the debug view
```
