---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} opens Media"
---

# Business Action: Open Media

Opens Media from its address and waits for its sources.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: media-browser-open
operations:
  - call:
      surface: web
      module: media-browser
      verb: open
    assert:
      - expr: '.data.opened == true'
        check: Media opened
```
