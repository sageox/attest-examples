---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should not see the credentials \"{name}\" in the application credentials list"
---

# Verification: The credentials are gone

Opens Settings > Application credentials afresh: no credentials of that name.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: application-credentials-not-listed
operations:
  - call:
      surface: web
      module: application-credentials
      verb: isNotListed
    body:
      name: $NAME
    assert:
      - expr: '.data.notListed == true'
        check: the credentials are no longer in the list
```
