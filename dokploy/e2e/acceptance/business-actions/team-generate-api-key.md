---
doc-audience: human
status: draft
aliases:
  primary:
    - "{persona} generates an API key named \"{key}\" expiring in \"{expiry}\""
---

# Business Action: Generate an API key

Profile → API/CLI Keys → Generate New Key: a name (suffixed per run and
scenario), the expiry, the active organization, Generate. In the dialog that
shows the key once, Copy to Clipboard, then Close. The key stays inside the
page; it never comes back to step code.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: team-generate-api-key
operations:
  - call:
      surface: web
      module: team
      verb: generateApiKey
    body:
      key: $KEY
      expiry: $EXPIRY
      run: $RUN_ID
      scenario: $SCENARIO_ID
    assert:
      - expr: '.data.copied == true'
        check: the key shown was copied
```
