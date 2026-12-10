---
aliases:
  verification:
    - "{persona} sees a match in the picker"
---

# The picker lists a match

The open picker lists at least one entry for what Ada typed. The screenshot
shows which.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: bug-picker-match
operations:
  - call: { surface: desktop, module: bug-desktop, verb: match }
    assert:
      - expr: '.data.picker == "lists a match"'
        check: Expected the picker to list a match for the search
      - expr: '.data.captured == true'
        check: A screenshot of the picker was kept
```
