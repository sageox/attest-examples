---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} opens the debug view for the assistant"
---

# Business Action: Open the debug view for the assistant

Settings > Voice assistants, the menu of the household's default assistant
("Home Assistant"), Debug. The debug view shows the assistant's latest runs
one at a time, newest first.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: voice-assistants-open-debug
operations:
  - call:
      surface: web
      module: voice-assistants
      verb: openDebug
    assert:
      - expr: '.data.opened == true'
        check: the debug view for the assistant opened
```
