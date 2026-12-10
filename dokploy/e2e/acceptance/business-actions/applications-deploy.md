---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} deploys \"{service}\" and waits until it is running"
---

# Business Action: Deploy and wait

General tab: Deploy, Confirm, then the Deployments tab until the new
deployment, which must appear first in the list, finishes. Dokploy lists only
the last 10, so a new deployment is recognized by the older rows moving down,
not by the count. Compose services deploy the same way; a database streams its
deploy into a log drawer that ends "Deployment completed successfully!".

```yaml runspec=primary
version: 2
source:
  kind: action
  id: applications-deploy
operations:
  - call:
      surface: web
      module: applications
      verb: deploy
    body:
      service: $SERVICE
    assert:
      - expr: '.data.started == true'
        check: pressing Deploy started a new deployment
      - expr: '.data.status == "done"'
        check: the deployment finished without an error
```
