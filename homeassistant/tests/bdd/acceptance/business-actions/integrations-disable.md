---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} disables the integration \"{integration}\""
---

# Business Action: Disable the integration entry

From the entry's menu on its integration page: Disable, confirming if asked.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: integrations-disable
operations:
  - call:
      surface: web
      module: integrations
      verb: setEntryEnabled
    body:
      enabled: no
    assert:
      - expr: '.data.done == true'
        check: the entry is shown as disabled
```
