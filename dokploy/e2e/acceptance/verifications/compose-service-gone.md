---
doc-audience: human
status: draft
aliases:
  verification:
    - "the service \"{member}\" of \"{service}\" should no longer be running"
---

# Verification: A service removed from the compose file is gone

The Containers tab, refreshed for a bounded time: no running container is
left for a service the compose file no longer has.

**Fails when:** the old service's container is still running after 90 s, an
orphan the redeploy left behind. Check a service still in the file to watch it
fail.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: compose-service-gone
operations:
  - call:
      surface: web
      module: compose
      verb: services
    body:
      service: $SERVICE
      first: $MEMBER
      want: stopped
    assert:
      - expr: '.data.noneRunning == true'
        check: the removed service left no running container
```
