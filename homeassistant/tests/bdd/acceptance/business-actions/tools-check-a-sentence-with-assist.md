---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} checks how Assist understands \"{sentence}\""
---

# Business Action: Check how Assist understands a sentence

Tools > Assist: parses the sentence without running anything.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: tools-check-a-sentence-with-assist
operations:
  - call:
      surface: web
      module: tools
      verb: parseSentence
    body:
      sentence: $SENTENCE
    assert:
      - expr: '.data.parsed == true'
        check: Assist answered for that sentence
```
