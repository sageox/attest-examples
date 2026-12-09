---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} opens quick search and types \"{text}\""
---

# Business Action: Open quick search and type

The search button in the Settings top bar opens quick search (the dialog Ctrl+K opens), then the text is typed into it.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: quick-search-open-and-type
operations:
  - call:
      surface: web
      module: quick-search
      verb: searchFor
    body:
      text: $TEXT
    assert:
      - expr: '.data.open == true'
        check: quick search is open with results
```
