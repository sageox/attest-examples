---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} changes the description of \"{title}\" to \"{description}\""
---

# Business Action: Change a job's description

Edit, replace the description, Update. Records the status of the PATCH the
Update button sent and the description it carried.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: job-change-description
operations:
  - call:
      surface: web
      module: job
      verb: editDescription
    body:
      title: $TITLE
      description: $DESCRIPTION
    assert:
      - expr: '.data.status == 200'
        check: Wasteland accepted the update
      - expr: '.data.closed == true'
        check: the edit form closed, which it does only after a save
```
