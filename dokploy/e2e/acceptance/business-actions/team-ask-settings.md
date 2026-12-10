---
doc-audience: human
status: draft
aliases:
  primary:
    - "{persona} asks Dokploy's server directly for the settings of \"{service}\""
---

# Business Action: Ask the server directly for a service's settings

From the persona's own signed-in browser, the request Dokploy's service page
sends (`<type>.one`), for the service whose id Jordan read when withholding it
(`team-grant-services`). Only the answer's status, error code and names are
kept, for the next step to judge.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: team-ask-settings
operations:
  - call:
      surface: web
      module: team
      verb: askForSettings
    body:
      service: $SERVICE
      type: $WITHHELD_SERVICE_TYPE
      id: $WITHHELD_SERVICE_ID
    assert:
      - expr: '.data.asked == true'
        check: the request was sent
```
