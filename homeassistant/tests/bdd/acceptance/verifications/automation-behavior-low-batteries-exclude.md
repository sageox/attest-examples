---
doc-audience: human
status: validated
aliases:
  verification:
    - "the low batteries the template lists should leave out \"{device}\""
---

# Verification: The battery list leaves a device out

Tools > Template shows a list without the device, and no error.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: automation-behavior-low-batteries-exclude
operations:
  - call:
      surface: web
      module: automation-behavior
      verb: templateOutcome
    body:
      expect: $DEVICE
      kind: "excludes"
    assert:
      - expr: '.data.matches == true'
        check: the list of low batteries leaves the device out, without an error
```
