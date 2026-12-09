---
doc-audience: human
status: validated
aliases:
  verification:
    - "the group \"{group}\" should be {state}"
---

# Verification: group is

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: helper-math-group-is
operations:
  - call:
      surface: web
      module: helper-math
      verb: groupIs
    body:
      group: $GROUP
      state: $STATE
    assert:
      - expr: '.data.matches == true'
        check: "the group is in a different state than its members imply"
```
