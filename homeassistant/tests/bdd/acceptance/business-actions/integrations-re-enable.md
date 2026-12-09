---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} re-enables the integration \"{integration}\""
---

# Business Action: Re-enable the integration entry

From the disabled entry: Enable, confirming if asked.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: integrations-re-enable
operations:
  - call:
      surface: web
      module: integrations
      verb: setEntryEnabled
    body:
      enabled: yes
    assert:
      - expr: '.data.done == true'
        check: the entry is back among the enabled ones
```
