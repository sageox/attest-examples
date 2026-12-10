---
doc-audience: human
status: draft
aliases:
  verification:
    - "the services \"{first}\" and \"{second}\" of \"{service}\" should be running"
---

# Verification: The compose's services are running

The Containers tab, refreshed for a bounded time: a container for each
named service, in state "running". It lists what Docker reports for the
compose project, not what Dokploy saved.

**Fails when:** either service has no running container after 90 s, for
example because the deploy never started it or it keeps exiting. Name a service
the file does not have to watch it fail.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: compose-services-running
operations:
  - call:
      surface: web
      module: compose
      verb: services
    body:
      service: $SERVICE
      first: $FIRST
      second: $SECOND
      want: running
    assert:
      - expr: '.data.allRunning == true'
        check: both services run in their own containers
```
