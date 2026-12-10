---
doc-audience: human
status: draft
aliases:
  verification:
    - "the services \"{first}\" and \"{second}\" of \"{service}\" should not be running"
---

# Verification: The compose's services are stopped

The Containers tab, refreshed for a bounded time: no container of either
named service is in state "running".

**Fails when:** a container of either service is still running after 90 s.
Check a compose that was never stopped to watch it fail.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: compose-services-stopped
operations:
  - call:
      surface: web
      module: compose
      verb: services
    body:
      service: $SERVICE
      first: $FIRST
      second: $SECOND
      want: stopped
    assert:
      - expr: '.data.noneRunning == true'
        check: neither service is still running
```
