---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} deploys \"{service}\" and waits until the deployment fails"
---

# Business Action: Deploy and wait for the failure

Deploy, Confirm, then the Deployments tab until the new deployment, on top
of the list, finishes. The step expects it to fail; the scenario then checks
what the failure left behind.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: applications-deploy-fails
operations:
  - call:
      surface: web
      module: applications
      verb: deploy
    body:
      service: $SERVICE
    assert:
      - expr: '.data.started == true'
        check: pressing Deploy started a new deployment, shown first
      - expr: '.data.status == "error"'
        check: the deployment ended in an error, as the scenario expects
```
