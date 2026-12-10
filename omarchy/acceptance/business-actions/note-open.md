---
aliases:
  fast:
    - "{persona} has the note \"{file}\" open in Write"
---

# A note is open in Write

Ada has a note open in Write, Omarchy's writing app, as the only window. The
note is a file in her home, so saving it asks nothing.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: note-open
operations:
  - call: { surface: desktop, module: apps, verb: openNote }
    body:
      file: $FILE
    assert:
      - expr: '.data.opened == true'
        check: Write shows the note
      - expr: '.data.windows == 1'
        check: It is the only window
```
