---
doc-audience: human
status: validated
aliases:
  verification:
    - "the automation \"{automation_name}\" should open"
---

# Verification: The automation opened

The automation's dialog opens under its name: quick search opens an entity's details.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: quick-search-automation-opened
operations:
  - call:
      surface: web
      module: quick-search
      verb: automationOpened
    assert:
      - expr: '.data.opened == true'
        check: the automation opened
```
