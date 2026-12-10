---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} opens the \"{tab}\" tab of \"{service}\""
---

# Business Action: Open a tab of a service

From Projects, the project, the service, then the tab, as a person gets there.
Works for applications, compose services and databases.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: applications-open-tab
operations:
  - call:
      surface: web
      module: applications
      verb: openTab
    body:
      service: $SERVICE
      tab: $TAB
    assert:
      - expr: '.data.opened == true'
        check: the tab is open
```
