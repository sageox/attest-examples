---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} opens the Overview"
---

# Business Action: Open the Overview

Opens the Overview, the home dashboard everyone lands on.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: home-open-the-overview
operations:
  - call:
      surface: web
      module: overview
      verb: openOverview
    assert:
      - expr: '.data.opened == true'
        check: the Overview drew
```
