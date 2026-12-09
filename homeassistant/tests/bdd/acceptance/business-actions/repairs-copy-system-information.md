---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} copies the system information"
---

# Business Action: Copy the system information

The Copy button, once the information has loaded.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: repairs-copy-system-information
operations:
  - call:
      surface: web
      module: repairs
      verb: copySystemInformation
    assert:
      - expr: '.data.toldCopied == true'
        check: Home Assistant said it copied the information
```
