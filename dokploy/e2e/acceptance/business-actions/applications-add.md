---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} adds an application \"{service}\" to \"{project}\""
---

# Business Action: Add an application to a project

The project's page: Create Service, Application, a name, Create. The name gets
a run-unique suffix (ready instances keep earlier runs' services); later steps
keep calling it by the name the feature uses.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: applications-add
operations:
  - call:
      surface: web
      module: applications
      verb: add
    body:
      service: $SERVICE
      project: $PROJECT
    assert:
      - expr: '.data.created == true'
        check: the new application shows in the project
```
