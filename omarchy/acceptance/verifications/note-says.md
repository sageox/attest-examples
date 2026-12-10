---
aliases:
  verification:
    - "{persona}'s note \"{file}\" says \"{text}\""
---

# The note says something

The file Write saved, read from the VM's disk, holds exactly the expected
text. The screenshot shows the note for a human.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: note-says
operations:
  - call: { surface: desktop, module: apps, verb: noteSays }
    body:
      file: $FILE
      text: $TEXT
    assert:
      - expr: '.data.says == $TEXT'
        check: The saved note holds the text
      - expr: '.data.captured == true'
        check: A screenshot of the note was kept
```
