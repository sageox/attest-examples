---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see both the original and the copy in the automation list"
---

# Verification: The original and the copy are both listed

Settings > Automations lists both automations by name, and the copy has its own address.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: automations-original-and-copy-listed
operations:
  - call:
      surface: web
      module: automations
      verb: bothListed
    assert:
      - expr: '.data.originalListed == true'
        check: the original is still listed
      - expr: '.data.copyListed == true'
        check: the copy is listed under its new name
      - expr: '.data.distinct == true'
        check: the copy is a separate automation, not the original renamed
```
