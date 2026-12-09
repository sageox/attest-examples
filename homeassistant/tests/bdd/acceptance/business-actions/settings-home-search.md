---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} searches for \"{query}\" from Settings"
---

# Business Action: Search from Settings

Settings, the magnifier in the top bar ("Search Home Assistant", the same
search the keyboard shortcut opens), then types the words.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: settings-home-search
operations:
  - call:
      surface: web
      module: settings-home
      verb: searchFromSettings
    body:
      query: $QUERY
```
