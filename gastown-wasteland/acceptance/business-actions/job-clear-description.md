---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} clears the description of \"{title}\""
---

# Business Action: Clear a job's description

Edit, empty the description field, Update. Records the status of the PATCH
the Update button sent and whether it carried a description at all.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: job-clear-description
operations:
  - call:
      surface: web
      module: job
      verb: editDescription
    body:
      title: $TITLE
      description: ""
    assert:
      - expr: '.data.status == 200'
        check: Wasteland accepted the update
      - expr: '.data.closed == true'
        check: the edit form closed, which it does only after a save
```
