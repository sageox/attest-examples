---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona}'s store has a backlog of orders waiting for approval"
---

# Business Action: A backlog of orders waiting for approval

A fresh namespace holding three healthy orders, each waiting for a manager's
approval: order-1101 and order-1102 from one import run, order-1201 from
another. Opens the namespace's workflows list.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: fixture-backlog
operations:
  - call:
      surface: web
      module: fixture
      verb: prepare
    body:
      dataset: "a backlog of approvals"
    assert:
      - expr: '.status == "completed"'
        check: the fixture created a namespace and Temporal started all three orders
      - expr: '.data.total == "3"'
        check: Temporal lists all three orders
  - call:
      surface: web
      module: fixture
      verb: openWorkflows
    assert:
      - expr: '.data.opened == true'
        check: the workflows list opened and showed its rows
```
