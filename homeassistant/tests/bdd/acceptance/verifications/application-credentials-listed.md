---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the credentials \"{name}\" in the application credentials list"
---

# Verification: The credentials are listed

Opens Settings > Application credentials afresh: the credentials are listed by name.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: application-credentials-listed
operations:
  - call:
      surface: web
      module: application-credentials
      verb: isListed
    body:
      name: $NAME
    assert:
      - expr: '.data.listed == true'
        check: the credentials are in the list
```
