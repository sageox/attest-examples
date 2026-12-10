---
doc-audience: human
status: draft
aliases:
  primary:
    - "{persona} asks Dokploy's server for the projects using the \"{key}\" key"
---

# Business Action: Ask the server for the projects with an API key

What a script does with the key: `project.all` with the copied key in
`x-api-key` and no browser session at all, so only the key can vouch for it.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: team-ask-with-key
operations:
  - call:
      surface: web
      module: team
      verb: askWithKey
    body:
      key: $KEY
    assert:
      - expr: '.data.asked == true'
        check: the request was sent
```
