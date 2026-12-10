---
doc-audience: human
status: validated
aliases:
  verification:
    - "the deployment log of \"{service}\" should name the image \"{image}\" as the reason"
---

# Verification: The log names the missing image

Opens the newest deployment's log and looks for a line that names the image
with the reason it could not be pulled (for example Docker's "manifest ... not
found"), not the "Pulling <image>" line that starts every pull.

**Fails when:** the log only says something went wrong ("Error occurred"), or
never mentions the image.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: observability-log-names-image
operations:
  - call:
      surface: web
      module: observability
      verb: failureReason
    body:
      service: $SERVICE
      image: $IMAGE
    assert:
      - expr: '.data.pullFailed == true'
        check: the log says the pull failed
      - expr: '.data.namesImage == true'
        check: the log names the image as the reason
```
