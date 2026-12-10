---
aliases:
  primary:
    - "{persona} searches the Region \"{picker}\" picker for \"{text}\""
---

# Search a Region picker

Ada opens the Omarchy menu, goes to Setup, then Region, opens the picker and
types into its search. The picker stays open.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: bug-search-region-picker
operations:
  - call: { surface: desktop, module: bug-desktop, verb: search }
    body:
      picker: $PICKER
      text: $TEXT
    assert:
      - expr: '.data.opened == true'
        check: The picker opened with its full list
      - expr: '.data.searched == true'
        check: The search narrowed the list
```
