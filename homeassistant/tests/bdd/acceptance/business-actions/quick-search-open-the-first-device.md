---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} narrows the results to Devices and opens the first result"
---

# Business Action: Narrow to Devices and open the first result

The Devices chip, then the first device listed.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: quick-search-open-the-first-device
operations:
  - call:
      surface: web
      module: quick-search
      verb: openFirstDevice
    assert:
      - expr: '.data.opened == true'
        check: a device page opened
```
