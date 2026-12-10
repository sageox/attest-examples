---
aliases:
  verification:
    - "{persona}'s clipboard holds the text \"{text}\""
---

# The clipboard holds the text

The clipboard offers text, and the text is the one Ada picked. `.data.offers`
names the types the clipboard offers instead when it offers no text.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: bug-clipboard-holds
operations:
  - call: { surface: desktop, module: bug-desktop, verb: holds }
    body:
      text: $TEXT
    assert:
      - expr: '.data.offers == "text"'
        check: Expected the clipboard to offer text after pasting a text entry
      - expr: '.data.text == $TEXT'
        check: Expected the clipboard's text to be the entry Ada picked
      - expr: '.data.captured == true'
        check: A screenshot of the desktop was kept
```
