---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} looks up the entities matching \"{text}\" in quick search"
---

# Business Action: Look up entities in quick search

Settings > Search, narrowed to Entities, then the text typed into its box. While
searching, quick search highlights its top match.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: harness-input-quick-search-entities
operations:
  - call:
      surface: web
      module: harness-input
      verb: quickSearchEntities
    body:
      text: $TEXT
    assert:
      - expr: '.data.open == true'
        check: quick search shows results with the top match highlighted
```
