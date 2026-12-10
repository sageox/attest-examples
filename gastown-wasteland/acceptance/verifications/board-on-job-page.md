---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} is on the page of the job \"{title}\""
---

# Verification: The job's page is open

Gives a navigation up to 5 s, then reads the address and the heading.

**Fails when:** the browser stays on the board, or opens another job.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: board-on-job-page
operations:
  - call:
      surface: web
      module: board
      verb: page
    body:
      expected: $TITLE
    assert:
      - expr: '.data.page == $TITLE'
        check: the page of the selected job after Enter
```
