---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} adds application credentials named \"{name}\" for the service \"{service}\""
---

# Business Action: Add application credentials

Settings > Application credentials > "Add application credential": the integration, a name (tagged per run, since scenarios share the instance), a synthetic OAuth client ID and secret, then Add. Passes once the list shows it.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: application-credentials-add
operations:
  - call:
      surface: web
      module: application-credentials
      verb: add
    body:
      name: $NAME
      service: $SERVICE
    assert:
      - expr: '.data.added == true'
        check: the credentials were added to the list
```
