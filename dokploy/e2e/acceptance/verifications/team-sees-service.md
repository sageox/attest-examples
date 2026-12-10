---
doc-audience: human
status: draft
aliases:
  verification:
    - "{persona} should see \"{service}\" in the project \"{project}\""
---

# Verification: The service shows in the project

Opens the project from Projects and looks for the service's card, by the name
this scenario gave it, refreshing twice if it is not there yet.

**Fails when:** no card with that name shows in the project.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: team-sees-service
operations:
  - call:
      surface: web
      module: team
      verb: projectServices
    body:
      project: $PROJECT
      shown: [$SERVICE]
      hidden: []
      run: $RUN_ID
      scenario: $SCENARIO_ID
    assert:
      - expr: '.data.allShown == true'
        check: the service shows in the project
```
