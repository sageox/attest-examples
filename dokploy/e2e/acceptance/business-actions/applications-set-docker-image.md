---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} sets \"{service}\" to deploy the Docker image \"{image}\""
---

# Business Action: Deploy from a Docker image

General tab: the Docker source, the image, Save. Nothing is deployed yet.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: applications-set-docker-image
operations:
  - call:
      surface: web
      module: applications
      verb: setDockerImage
    body:
      service: $SERVICE
      image: $IMAGE
    assert:
      - expr: '.data.saved == true'
        check: Dokploy confirmed the image was saved
```
