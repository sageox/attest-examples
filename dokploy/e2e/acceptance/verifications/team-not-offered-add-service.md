---
doc-audience: human
status: draft
aliases:
  verification:
    - "{persona} should not be offered a way to add a service"
---

# Verification: No Create Service on the project page

Reads the project page the persona is on, once it has loaded and its
permissions query had time to answer.

**Fails when:** the page shows Create Service.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: team-not-offered-add-service
operations:
  - call:
      surface: web
      module: team
      verb: addServiceOffered
    assert:
      - expr: '.data.offered == false'
        check: the page offers no way to add a service
```
