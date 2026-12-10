---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see sharing of usage statistics turned on"
    - "sharing of usage statistics should still be on after the reload"
---

# Verification: Usage statistics shown as shared

Reads the Analytics page as it is showing now, without navigating, so it can
follow a reload: the Usage switch is on.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: analytics-usage-shown-on
operations:
  - call:
      surface: web
      module: analytics
      verb: sharingShown
    assert:
      - expr: '.data.loaded == true'
        check: the Analytics page drew its switches
      - expr: '.data.usage == true'
        check: sharing of usage statistics shows on
```
