---
doc-audience: human
status: draft
aliases:
  verification:
    - "the service \"{member}\" of \"{service}\" should not answer on \"{host}\""
---

# Verification: A compose domain no longer answers

Opens the host through the instance's Traefik and passes only when Traefik
itself says it has no route for it ("404 page not found"), twice in a row.

**Fails when:** the service still answers after 90 s, or nothing answers at
all: a refused or timed-out request says nothing about the domain, so it never
counts as a pass. Check a domain still switched on to watch it fail.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: compose-service-silent
operations:
  - call:
      surface: web
      module: compose
      verb: silent
    body:
      service: $SERVICE
      member: $MEMBER
      host: $HOST
    assert:
      - expr: '.data.silent == true'
        check: Traefik has no route left for the domain
```
