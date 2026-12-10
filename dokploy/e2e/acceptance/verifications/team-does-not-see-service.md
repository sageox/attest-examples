---
doc-audience: human
status: draft
aliases:
  verification:
    - "{persona} should not see \"{service}\" in the project \"{project}\""
---

# Verification: The service is not in the project

Looks for this scenario's own service by the name it was given, never for
"only these services": ready instances keep what earlier runs created.

**Fails when:** a card with that name shows in the project once its services
have loaded.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: team-does-not-see-service
operations:
  - call:
      surface: web
      module: team
      verb: projectServices
    body:
      project: $PROJECT
      shown: []
      hidden: [$SERVICE]
      run: $RUN_ID
      scenario: $SCENARIO_ID
    assert:
      - expr: '.data.noneHidden == true'
        check: nothing by that name was created
```
