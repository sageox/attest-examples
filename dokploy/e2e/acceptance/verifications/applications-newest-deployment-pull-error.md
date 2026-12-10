---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the newest deployment of \"{service}\" marked as failed, with the pull error in its log"
---

# Verification: The newest deployment failed on the pull

Opens the newest deployment's log and looks for the line that names the image
this scenario last set together with why it could not be pulled.

**Fails when:** the deployment is not marked "error", or its log does not say
the pull failed and which image it was ("Pulling <image>" alone does not count).

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: applications-newest-deployment-pull-error
operations:
  - call:
      surface: web
      module: observability
      verb: failureReason
    body:
      service: $SERVICE
    assert:
      - expr: '.data.status == "error"'
        check: the newest deployment is shown as failed
      - expr: '.data.pullFailed == true'
        check: the log says the pull failed
      - expr: '.data.namesImage == true'
        check: the log names the image that could not be pulled
```
