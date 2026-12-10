---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the \"{cover}\" is open"
---

# Verification: The cover is open

The cover's own dialog shows Open.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: automations-cover-is-open
operations:
  - call:
      surface: web
      module: automations
      verb: coverState
    body:
      cover: $COVER
    assert:
      - expr: '.data.shown == "Open"'
        check: the cover opened; if it still shows Closed, the automation did not run its action
```
