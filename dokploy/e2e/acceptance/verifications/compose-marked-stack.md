---
doc-audience: human
status: draft
aliases:
  verification:
    - "{persona} should see \"{service}\" marked as a stack"
---

# Verification: The compose is marked as a stack

General tab: the badge beside "Deploy Settings" reads "Stack".

**Fails when:** it reads "Compose", so the type chosen at creation was not
kept.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: compose-marked-stack
operations:
  - call:
      surface: web
      module: compose
      verb: badge
    body:
      service: $SERVICE
    assert:
      - expr: '.data.badge == "Stack"'
        check: Dokploy shows the compose as a stack
```
