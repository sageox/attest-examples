---
doc-audience: human
status: draft
aliases:
  verification:
    - "{persona} should see \"{service}\" but not \"{hidden}\" in the project \"{project}\""
---

# Verification: One service shows in the project, the other does not

Opens the project from Projects and reads its service cards once they loaded.

**Fails when:** the given service has no card, or the withheld one has a card,
in this persona's own view of the project.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: team-sees-service-not-other
operations:
  - call:
      surface: web
      module: team
      verb: projectServices
    body:
      project: $PROJECT
      shown: [$SERVICE]
      hidden: [$HIDDEN]
      run: $RUN_ID
      scenario: $SCENARIO_ID
    assert:
      - expr: '.data.allShown == true'
        check: the service given shows in the project
      - expr: '.data.noneHidden == true'
        check: the service withheld does not show
```
