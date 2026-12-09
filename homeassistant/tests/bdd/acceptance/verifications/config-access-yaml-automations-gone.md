---
doc-audience: human
status: draft
aliases:
  verification:
    - "{persona} should no longer see \"{first}\" or \"{second}\" in the automation list"
---

# Verification: The hand-written automations are gone

The automation list, freshly loaded, has neither automation, and Home
Assistant has no entity left for them.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: config-access-yaml-automations-gone
operations:
  - call:
      surface: web
      module: config-access
      verb: yamlAutomationsGone
    assert:
      - expr: '.data.porch == true'
        check: the porch automation is gone
      - expr: '.data.garage == true'
        check: the garage automation is gone
```
