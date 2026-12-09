---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} opens About in Settings"
---

# Business Action: Open About in Settings

Settings > About: the version of Home Assistant and where to go for help.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: about-open
operations:
  - call:
      surface: web
      module: about
      verb: open
    assert:
      - expr: '.data.opened == true'
        check: About opened
```
