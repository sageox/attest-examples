---
doc-audience: human
status: draft
aliases:
  primary:
    - "{persona} asks Dokploy's server directly to add an application named \"{service}\" to \"{project}\""
---

# Business Action: Ask the server directly to add an application

From the persona's own signed-in browser, the request Create Service →
Application sends (`application.create`), for the project's default
environment. The name gets a suffix unique to the run and scenario, the same
in every persona's browser.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: team-ask-add-application
operations:
  - call:
      surface: web
      module: team
      verb: askToAddApplication
    body:
      service: $SERVICE
      project: $PROJECT
      run: $RUN_ID
      scenario: $SCENARIO_ID
    assert:
      - expr: '.data.asked == true'
        check: the request was sent
```
