---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see only the new name in the automation list"
---

# Verification: Only the new name is listed

Settings > Automations, freshly loaded: the automation appears under its new name, and nothing is left under the old one.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: automations-renamed-automation-listed
operations:
  - call:
      surface: web
      module: automations
      verb: renamedListed
    assert:
      - expr: '.data.newListed == true'
        check: the automation is listed under its new name
      - expr: '.data.oldListed == false'
        check: nothing is listed under the old name any more
```
