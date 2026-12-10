---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the summaries \"{first}\", \"{second}\" and \"{third}\" on the Overview"
---

# Verification: The summaries are on the Overview

The Overview sums the home up in summary cards.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: home-summaries-shown
operations:
  - call:
      surface: web
      module: overview
      verb: summariesShown
    body:
      summaries:
        - $FIRST
        - $SECOND
        - $THIRD
    assert:
      - expr: '.data.allShown == true'
        check: each summary is on the Overview
```
