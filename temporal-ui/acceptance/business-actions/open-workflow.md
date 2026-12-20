---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} opens the workflow \"{id}\""
---

# Business Action: Open a workflow

Goes to the namespace's workflows list and clicks the workflow's ID, as a
person does, landing on its page.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: open-workflow
operations:
  - call:
      surface: web
      module: page
      verb: openWorkflow
    body:
      id: $ID
    assert:
      - expr: '.data.opened == true'
        check: the workflow's page opened
      - expr: '.data.id == $ID'
        check: the page is this workflow's
```
