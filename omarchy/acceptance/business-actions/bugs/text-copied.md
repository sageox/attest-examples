---
aliases:
  fast:
    - "{persona} has copied the text \"{text}\""
---

# A text is on the clipboard

Ada has copied the text, as text, the way an application's Copy does.
Omarchy's clipboard history records it as its newest entry.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: bug-text-copied
operations:
  - call: { surface: desktop, module: bug-desktop, verb: copy }
    body:
      text: $TEXT
    assert:
      - expr: '.data.copied == true'
        check: The clipboard holds the text
```
