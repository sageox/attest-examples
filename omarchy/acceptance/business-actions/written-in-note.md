---
aliases:
  fast:
    - "{persona} has written \"{text}\" in the note"
---

# Something is written in the note

Ada has typed a line into her note and saved it.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: written-in-note
operations:
  - call: { surface: desktop, module: apps, verb: write }
    body:
      text: $TEXT
    assert:
      - expr: '.data.saved == true'
        check: The note changed and was saved
```
