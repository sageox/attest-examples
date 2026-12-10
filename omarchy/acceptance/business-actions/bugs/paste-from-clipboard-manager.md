---
aliases:
  primary:
    - "{persona} pastes \"{text}\" from the clipboard manager"
---

# Paste an entry from the clipboard manager

Ada opens the clipboard manager and presses Enter on its first entry, the
text she copied last. Omarchy pastes the entry into the focused window, her note in Write.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: bug-paste-from-clipboard-manager
operations:
  - call: { surface: desktop, module: bug-desktop, verb: pasteLatest }
    assert:
      - expr: '.data.picked == $TEXT'
        check: The clipboard manager's first entry is the text Ada copied
```
