---
doc-audience: human
status: draft
aliases:
  verification:
    - "the service \"{member}\" of \"{service}\" should answer on \"{host}\""
---

# Verification: A compose service answers on its domain

Opens the host through the instance's Traefik and reads `/service.txt`,
which each suite service fills with its own name. Passes when the named
service answers twice in a row.

**Fails when:** after 90 s the host gets Traefik's own page, nothing, or
another service's name (the domain routes to the wrong service). Name the
other service to watch it fail.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: compose-service-answers
operations:
  - call:
      surface: web
      module: compose
      verb: answers
    body:
      service: $SERVICE
      member: $MEMBER
      host: $HOST
    assert:
      - expr: '.data.answers == true'
        check: the named service answers on the domain
```
