---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should not see the domain \"{host}\" on \"{service}\""
---

# Verification: The domain is gone from the list

Opens the service's Domains tab afresh and looks for the host.

**Fails when:** the host is still listed, for example because the delete was
only removed from the page and came back on the next load.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: domains-not-listed
operations:
  - call:
      surface: web
      module: domains
      verb: listing
    body:
      service: $SERVICE
      host: $HOST
    assert:
      - expr: '.data.listed == false'
        check: the deleted domain is not listed
```
