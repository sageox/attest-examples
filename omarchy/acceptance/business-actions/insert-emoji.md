---
aliases:
  primary:
    - "{persona} inserts the \"{name}\" emoji from the emoji picker"
---

# Insert an emoji from the emoji picker

Ada opens the emoji picker, types the emoji's name and presses Enter. Omarchy
puts the emoji into the focused window, her note.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: insert-emoji
operations:
  - call: { surface: desktop, module: emoji, verb: insert }
    body:
      name: $NAME
    assert:
      - expr: '.data.inserted == true'
        check: Something reached the note, and Ada saved it
```
