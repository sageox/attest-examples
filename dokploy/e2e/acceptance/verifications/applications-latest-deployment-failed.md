---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the latest deployment of \"{service}\" marked as failed"
---

# Verification: The newest deployment is marked failed

Opens the service's Deployments tab afresh and reads the first row.

**Fails when:** the newest deployment shows anything but "error", for example
"done" because a missing image was reported as a success.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: applications-latest-deployment-failed
operations:
  - call:
      surface: web
      module: applications
      verb: newestDeployment
    body:
      service: $SERVICE
    assert:
      - expr: '.data.status == "error"'
        check: the failed deployment is shown as failed
```
