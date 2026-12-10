---
doc-audience: human
status: draft
aliases:
  verification:
    - "{persona} should be told to redeploy \"{service}\" for the domain to take effect"
    - "{persona} should be told to redeploy \"{service}\" for the change to take effect"
---

# Verification: Dokploy says a compose domain needs a redeploy

Compose domains are labels written at deploy time, so a change does nothing
until the next deploy. The Domains tab must say so in place, not only in a
passing toast.

**Fails when:** the Domains tab does not ask for a redeploy, which leaves a
user expecting the domain to work already.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: compose-redeploy-hint
operations:
  - call:
      surface: web
      module: compose
      verb: redeployHint
    body:
      service: $SERVICE
    assert:
      - expr: '.data.hinted == true'
        check: the Domains tab asks for a redeploy
```
