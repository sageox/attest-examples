---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see only the script \"{shown}\", not \"{hidden}\", in the filtered script list"
---

# Verification: The filtered list shows only the labeled script

Reads the filtered list where it is: the labeled script is there, the other is not.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: scripts-filtered
operations:
  - call:
      surface: web
      module: scripts
      verb: filteredShows
    body:
      shown: $SHOWN
      hidden: $HIDDEN
    assert:
      - expr: '.data.hasShown == true'
        check: the labeled script is listed
      - expr: '.data.hasHidden == false'
        check: the script without the label is not
```
