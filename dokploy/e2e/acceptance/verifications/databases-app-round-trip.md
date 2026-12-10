---
doc-audience: human
status: draft
aliases:
  verification:
    - "an app in \"{environment}\" should store \"{note}\" in \"{service}\" and read it back using the internal connection URL Dokploy shows"
---

# Verification: An app stores and reads back a value using the internal connection URL

Copies the Internal Connection URL off the database's General tab into a
new compose app in the same environment, deploys it, and reads what it read
back. The app writes the note (with a run-unique suffix) with the engine's own
client, retrying while the database finishes its first start, then reads it
back the same way.

**Fails when:** the URL Dokploy shows does not connect from another service
(wrong host, port, user or password), the write is refused, or what comes back
differs from what was written. Change one character of the URL to watch it
fail.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: databases-app-round-trip
operations:
  - call:
      surface: web
      module: databases
      verb: connectApp
    body:
      database: $SERVICE
      environment: $ENVIRONMENT
      note: $NOTE
    exports:
      APP: .data.app
    assert:
      - expr: '.data.prepared == true'
        check: the app was created with the URL, its compose file and a domain
  - call:
      surface: web
      module: applications
      verb: deploy
    body:
      service: $APP
    assert:
      - expr: '.data.started == true'
        check: pressing Deploy started a new deployment
      - expr: '.data.status == "done"'
        check: the deployment finished without an error
  - call:
      surface: web
      module: databases
      verb: readBack
    body:
      database: $SERVICE
    assert:
      - expr: '.data.readBack == true'
        check: the app read back exactly what it stored
```
