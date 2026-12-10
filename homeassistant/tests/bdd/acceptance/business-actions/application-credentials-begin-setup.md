---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} starts setting up the integration \"{service}\" with application credentials"
---

# Business Action: Start setting up an integration that signs in with application credentials

Settings > Devices & services > Add integration > the service. Home Assistant answers with the credentials to pick from (several registered), the service's own sign-in (one registered), or the credential form (none). The sign-in itself needs the real service and is left unanswered.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: application-credentials-begin-setup
operations:
  - call:
      surface: web
      module: application-credentials
      verb: beginSetup
    body:
      service: $SERVICE
    assert:
      - expr: '.data.answered == true'
        check: Home Assistant asked which credentials to use, or opened the sign-in
```
