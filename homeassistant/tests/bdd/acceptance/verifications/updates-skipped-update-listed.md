---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the skipped update in the list of updates"
---

# Verification: The skipped update is listed

With skipped updates shown, it is listed under them.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: updates-skipped-update-listed
operations:
  - call:
      surface: web
      module: updates
      verb: listed
    body:
      where: "skipped"
    assert:
      - expr: '.data.skippedListed == true'
        check: the update is listed as skipped
```
