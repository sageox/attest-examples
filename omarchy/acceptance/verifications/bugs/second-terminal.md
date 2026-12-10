---
aliases:
  verification:
    - "{persona} has a second terminal, in \"{folder}\""
---

# A second terminal is open in the folder

Hyprland lists two terminal windows, and the title of the newest names the
folder.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: bug-second-terminal
operations:
  - call: { surface: desktop, module: bug-desktop, verb: secondTerminal }
    body:
      folder: $FOLDER
    assert:
      - expr: '.data.terminals == 2'
        check: Expected two terminals after pressing the Terminal key again
      - expr: '.data.newestInFolder == true'
        check: Expected the new terminal to be in the folder
      - expr: '.data.captured == true'
        check: A screenshot of the desktop was kept
```
