---
doc-audience: human
status: draft
aliases:
  primary:
    - "{persona} adds an application named \"{service}\" to \"{project}\""
---

# Business Action: Add an application from the project page

The project's page: Create Service, Application, a name, Create, then its card
in the project. Same screens as `applications-add`, but the name is derived
from the run and scenario instead of random, so another persona's browser can
look for exactly this one.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: team-add-application
operations:
  - call:
      surface: web
      module: team
      verb: addApplication
    body:
      service: $SERVICE
      project: $PROJECT
      run: $RUN_ID
      scenario: $SCENARIO_ID
    assert:
      - expr: '.data.created == true'
        check: the new application has a card in the project
```
