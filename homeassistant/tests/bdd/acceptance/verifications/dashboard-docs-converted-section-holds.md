---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see the manual section keep the lights \"{first}\" and \"{second}\" but not \"{third}\""
---

# Verification: dashboard-docs-converted-section-holds

After a fresh load the saved section is a list of its own cards, showing the first two lights and not the one moved into the room afterwards.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: dashboard-docs-converted-section-holds
operations:
  - call:
      surface: web
      module: dashboard-docs
      verb: convertedSectionHolds
    body:
      first: $FIRST
      second: $SECOND
      absent: $THIRD
    assert:
      - expr: '.data.matches == true'
        check: the section froze with the lights it had and not the later one
```
