---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should land on the Overview dashboard"
---

# Verification: Lands on the Overview

The Overview dashboard is drawn.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: profile-land-on-the-overview
operations:
  - call:
      surface: web
      module: profile
      verb: landedOnOverview
    assert:
      - expr: '.data.onOverview == true'
        check: the Overview dashboard is open
```
