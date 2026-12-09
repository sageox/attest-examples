---
doc-audience: human
status: validated
aliases:
  verification:
    - "sharing of usage statistics should still be off after the restart"
---

# Verification: Nothing shared after a restart

Opens Settings > System > Analytics afresh: Usage is off, and so is every
other switch, so the installation shares nothing.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: analytics-usage-saved-off
operations:
  - call:
      surface: web
      module: analytics
      verb: sharingSaved
    assert:
      - expr: '.data.loaded == true'
        check: the Analytics page drew its switches
      - expr: '.data.usage == false'
        check: sharing of usage statistics stayed off
      - expr: '.data.allOff == true'
        check: nothing else is shared either
```
