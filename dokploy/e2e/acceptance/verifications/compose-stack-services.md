---
doc-audience: human
status: draft
aliases:
  verification:
    - "the services \"{first}\" and \"{second}\" of \"{service}\" should be running as Swarm stack services"
---

# Verification: The compose runs as a Swarm stack

The Containers tab lists Swarm tasks for a stack: a Node column and names of
the form `<stack>_<service>.<n>`. Each named service must have one running.

**Fails when:** either service has no running task after 90 s, or the tab
lists plain compose containers, meaning it was deployed with Docker Compose
instead.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: compose-stack-services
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
        check: both services run
      - expr: '.data.stack == true'
        check: they run as tasks of a Swarm stack
```
