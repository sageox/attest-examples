---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should find the toggle listed among the helpers, still on after a reload"
---

# Verification: The toggle is kept

After a fresh page load the toggle is still in Helpers and still on: what
automations and dashboards read is what the owner set.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: settings-toggle-is-kept
operations:
  - call:
      surface: web
      module: settings
      verb: toggleKept
    assert:
      - expr: '.data.stillOn == true'
        check: the toggle is listed among the helpers and stayed on after a reload
```
