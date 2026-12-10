---
doc-audience: human
status: validated
aliases:
  verification:
    - "the result after the first should be highlighted in quick search"
---

# Verification: The arrow key moved the highlight

Reads which quick search row the keyboard highlights: the row right below the
top match, no longer the top match itself.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: harness-input-quick-search-highlight
operations:
  - call:
      surface: web
      module: harness-input
      verb: quickSearchHighlight
    assert:
      - expr: '.data.movedDown == true'
        check: the down arrow moved the highlight to the next result
```
