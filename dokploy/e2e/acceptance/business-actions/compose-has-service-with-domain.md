---
doc-audience: human
status: draft
aliases:
  fast:
    - "{persona} has a Compose service \"{service}\" in \"{project}\" running \"{file}\" with the domain \"{host}\" on \"{member}\""
---

# Business Action: A compose service running a suite file, with a domain on one service

As a compose service running a suite file, with the domain added for the
named service on port 80 before the deploy, so it is live from the start.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: compose-has-service-with-domain
operations:
  - call:
      surface: web
      module: compose
      verb: add
    body:
      service: $SERVICE
      project: $PROJECT
      type: docker-compose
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
      module: compose
      verb: addDomain
    body:
      service: $SERVICE
      host: $HOST
      member: $MEMBER
      port: "80"
    assert:
      - expr: '.data.listed == true'
        check: the domain shows on the Domains tab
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
