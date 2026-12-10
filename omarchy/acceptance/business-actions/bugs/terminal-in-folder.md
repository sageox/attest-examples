---
aliases:
  fast:
    - "{persona} has a terminal open in the folder \"{folder}\""
---

# A terminal is open in a folder

Ada presses Omarchy's Terminal key at the fresh desktop, makes the folder and
goes into it. The terminal's title then names the folder.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: bug-terminal-in-folder
operations:
  - call: { surface: desktop, module: bug-desktop, verb: openTerminal }
    assert:
      - expr: '.data.windows == 1'
        check: The terminal is the only window
  - call: { surface: desktop, module: bug-desktop, verb: enterFolder }
    body:
      folder: $FOLDER
    assert:
      - expr: '.data.inFolder == true'
        check: The terminal is in the folder
```
