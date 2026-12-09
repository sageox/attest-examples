---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} opens the latest trace of the script \"{script}\""
---

# Business Action: Open a script's latest trace

Opens the script's traces, which show its most recent run first.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: scripts-open-latest-trace
operations:
  - call:
      surface: web
      module: scripts
      verb: openLatestTrace
    body:
      script: $SCRIPT
    assert:
      - expr: '.data.traced == true'
        check: Home Assistant drew the script's last run
```
