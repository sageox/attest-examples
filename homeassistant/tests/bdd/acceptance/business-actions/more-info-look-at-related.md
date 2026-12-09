---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} looks at what is related to it"
---

# Business Action: See what is related to a device

In the device's details: the menu, then Related.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: more-info-look-at-related
operations:
  - call:
      surface: web
      module: more-info
      verb: openRelated
    assert:
      - expr: '.data.opened == true'
        check: the Related view opened
```
