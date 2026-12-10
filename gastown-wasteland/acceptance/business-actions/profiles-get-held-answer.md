---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} gets the held answer for the profile search"
---

# Business Action: The held lookup answer arrives

The gate sends the lookup answer it held, unchanged, and reports once the
browser has taken it.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: profiles-get-held-answer
operations:
  - call:
      surface: web
      module: network
      verb: deliver
    body:
      to: "the profile search"
    assert:
      - expr: '.data.delivered == true'
        check: the browser took the held answer
      - expr: '.data.status == 200'
        check: the held answer was a success
```
