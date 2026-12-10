---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the script \"{script_name}\" listed as related"
---

# Verification: The script is listed as related

In the Related view, the script made earlier is listed under Scripts.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: more-info-script-listed-as-related
operations:
  - call:
      surface: web
      module: more-info
      verb: relatedListed
    body:
      kind: script
      name: $SCRIPT_NAME
    assert:
      - expr: '.data.listed == true'
        check: the script is listed under Scripts
```
