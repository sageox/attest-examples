---
doc-audience: human
status: draft
aliases:
  verification:
    - "Home Assistant should be running normally, not in recovery mode"
---

# Verification: Running normally

The dashboard, freshly loaded, from a Home Assistant that is not in
recovery mode.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: config-access-running-normally
operations:
  - call:
      surface: web
      module: config-access
      verb: runningNormally
    assert:
      - expr: '.data.normal == true'
        check: "Home Assistant runs normally, not in recovery mode"
```
