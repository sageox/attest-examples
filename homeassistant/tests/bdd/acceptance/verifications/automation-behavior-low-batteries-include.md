---
doc-audience: human
status: validated
aliases:
  verification:
    - "the low batteries the template lists should include \"{device}\""
---

# Verification: The battery list names a device

Tools > Template shows a list that names the device, and no error. Other low batteries on the instance may be listed too.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: automation-behavior-low-batteries-include
operations:
  - call:
      surface: web
      module: automation-behavior
      verb: templateOutcome
    body:
      expect: $DEVICE
      kind: "includes"
    assert:
      - expr: '.data.matches == true'
        check: the list of low batteries names the device
```
