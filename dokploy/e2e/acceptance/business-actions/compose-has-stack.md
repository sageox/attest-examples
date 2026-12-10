---
doc-audience: human
status: draft
aliases:
  fast:
    - "{persona} has a Compose service \"{service}\" of type \"{type}\" in \"{project}\" running \"{file}\""
---

# Business Action: A compose service of a given type running a suite file

As a compose service running a suite file, created with the given Compose
Type ("Stack" deploys it as a Swarm stack).

```yaml runspec=fast
version: 2
source:
  kind: action
  id: compose-has-stack
operations:
  - call:
      surface: web
      module: compose
      verb: add
    body:
      service: $SERVICE
      project: $PROJECT
      type: $TYPE
    assert:
      - expr: '.data.created == true'
        check: the new compose shows in the project
  - call:
      surface: web
      module: compose
      verb: paste
    body:
      service: $SERVICE
      file: $FILE
    assert:
      - expr: '.data.typedAsWritten == true'
        check: the editor holds the compose file exactly as written
      - expr: '.data.saved == true'
        check: Dokploy confirmed the compose file was saved
  - call:
      surface: web
      module: compose
      verb: addReadingDomain
    body:
      service: $SERVICE
    assert:
      - expr: '.data.listed == true'
        check: the web service has a domain to read it through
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
