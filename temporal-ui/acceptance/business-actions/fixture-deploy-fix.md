---
doc-audience: human
status: validated
aliases:
  fast:
    - "the team has deployed a fix for shipping labels"
---

# Business Action: The team deploys the shipping-label fix

Ships the label fix to the store's worker, as a deploy would. Orders that
already failed stay failed; a label made after the deploy succeeds.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: fixture-deploy-fix
operations:
  - call:
      surface: web
      module: fixture
      verb: deployFix
    assert:
      - expr: '.data.deployed == true'
        check: the store's worker runs the fixed label code
```
