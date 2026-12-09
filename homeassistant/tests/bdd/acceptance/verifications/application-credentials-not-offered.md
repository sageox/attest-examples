---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should not be offered the application credentials \"{name}\" when starting to set up the integration \"{service}\""
---

# Verification: The removed credentials are not offered

Starts setting up the integration afresh: the removed credentials are neither in the list to pick from nor used for the sign-in. The setup is then closed unanswered.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: application-credentials-not-offered
operations:
  - call:
      surface: web
      module: application-credentials
      verb: notOffered
    body:
      name: $NAME
      service: $SERVICE
    assert:
      - expr: '.data.notOffered == true'
        check: the removed credentials are not offered or used
```
