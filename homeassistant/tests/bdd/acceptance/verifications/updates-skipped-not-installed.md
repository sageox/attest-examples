---
doc-audience: human
status: validated
aliases:
  verification:
    - "the skipped update should not be installed"
---

# Verification: The skipped update was not installed

Home Assistant reports the skipped update still on its old version.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: updates-skipped-not-installed
operations:
  - call:
      surface: web
      module: updates
      verb: allButSkippedInstalled
    assert:
      - expr: '.data.skippedNotInstalled == true'
        check: the skipped update was left alone
```
