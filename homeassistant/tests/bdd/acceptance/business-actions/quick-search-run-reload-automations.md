---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} opens quick search for commands and runs the command to reload automations"
---

# Business Action: Reload automations from quick search

Quick search (Settings > Search), narrowed to Commands: "Automations", whose
second line says Reload.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: quick-search-run-reload-automations
operations:
  - call:
      surface: web
      module: quick-search
      verb: runReloadAutomationsCommand
    assert:
      - expr: '.data.ran == true'
        check: quick search offered the command to reload automations
      - expr: '.data.closed == true'
        check: quick search closed once the command ran
```
