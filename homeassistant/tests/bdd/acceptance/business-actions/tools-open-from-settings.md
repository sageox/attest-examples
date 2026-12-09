---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} opens Tools from Settings"
---

# Business Action: Open Tools from Settings

Settings lists Tools (called Developer tools, in the sidebar, before 2026.8). The person opens it from there; the step also notes whether anything is still called Developer tools.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: tools-open-from-settings
operations:
  - call:
      surface: web
      module: tools
      verb: openFromSettings
    assert:
      - expr: '.data.opened == true'
        check: Tools opened from its entry in Settings
```
