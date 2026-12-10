---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} opens Dokploy for the first time"
---

# Business Action: Open Dokploy for the first time

```yaml runspec=primary
version: 2
source:
  kind: action
  id: onboarding-open-first-time
operations:
  - call:
      surface: web
      module: onboarding
      verb: firstVisit
    assert:
      - expr: '.data.path == "/register"'
        check: a never-set-up Dokploy sends its first visitor to the setup page
```
