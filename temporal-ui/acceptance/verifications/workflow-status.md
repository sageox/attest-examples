---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} sees the workflow \"{id}\" as {status}"
---

# Verification: The workflow's page shows its status

Reads the workflow ID in the page's heading and the status badge beside it,
once the page has every answer it asked for. The page re-reads a running
workflow every 10 seconds, so the check looks for up to 25 seconds, as a
person waiting on it would.

**Fails when:** the page is another workflow's, or shows another status.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: workflow-status
operations:
  - call:
      surface: web
      module: page
      verb: header
    body:
      status: $STATUS
    assert:
      - expr: '.data.settled == true'
        check: the screen settled
      - expr: '.data.id == $ID'
        check: the page is this workflow's
      - expr: '.data.status == $STATUS'
        check: the page to show the workflow's status
```
