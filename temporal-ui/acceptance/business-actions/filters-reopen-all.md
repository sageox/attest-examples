---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} comes back to all workflows after a reload"
---

# Business Action: Come back to all workflows after a reload

Opens the namespace's workflows list afresh, with no narrowing in its
address, as a later visit would. The page loads anew, so whatever it
remembers comes from the browser's storage, not from the page Riley left.

**Fails when:** the list does not show its rows.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: filters-reopen-all
operations:
  - call:
      surface: web
      module: fixture
      verb: openWorkflows
    assert:
      - expr: '.data.opened == true'
        check: the workflows list opened afresh and showed its rows
```
