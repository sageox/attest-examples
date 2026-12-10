---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} reloads the job \"{title}\""
---

# Business Action: Reload a job's page

Loads the job's page again from its address, as a reload or a later visit
would. Nothing the page held in memory survives.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: job-reload
operations:
  - call:
      surface: web
      module: job
      verb: reopen
    body:
      title: $TITLE
    assert:
      - expr: '.data.reloaded == true'
        check: the job's page loaded again
```
