---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} types \"{request}\" to Assist"
---

# Business Action: Ask Assist

Opens Assist from the Overview and types the request, as a person would on a laptop. Home Assistant's own local agent answers; no cloud service or language model is involved.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: settings-ask-assist
operations:
  - call:
      surface: web
      module: settings
      verb: askAssist
    body:
      request: $REQUEST
    assert:
      - expr: '.data.answered == true'
        check: Assist answered the request
```
