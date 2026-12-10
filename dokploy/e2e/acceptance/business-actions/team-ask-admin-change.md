---
doc-audience: human
status: draft
aliases:
  primary:
    - "{persona} asks Dokploy's server directly to <change>"
---

# Business Action: Ask the server directly to change a settings screen

Matches the `admin-screens` Scenario Outline step as written; its Examples row
supplies `screen` and `change`. From the persona's own signed-in browser, the
request that screen's form sends (`settings.assignDomainServer`,
`server.create`, `destination.create`, `notification.createSlack`,
`certificates.create`), with synthetic values that reach nothing. The quoted
name or host gets a suffix unique to the run and scenario.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: team-ask-admin-change
operations:
  - call:
      surface: web
      module: team
      verb: askAdminChange
    body:
      screen: $SCREEN
      change: $CHANGE
      run: $RUN_ID
      scenario: $SCENARIO_ID
    assert:
      - expr: '.data.asked == true'
        check: the request was sent
```
