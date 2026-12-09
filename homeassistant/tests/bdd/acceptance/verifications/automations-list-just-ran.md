---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see in the automation list that the automation has just run"
---

# Verification: The list shows the automation just ran

The Last triggered column for the automation says "now".

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: automations-list-just-ran
operations:
  - call:
      surface: web
      module: automations
      verb: justRanInList
    assert:
      - expr: '.data.justRan == true'
        check: the list shows the automation ran just now
```
