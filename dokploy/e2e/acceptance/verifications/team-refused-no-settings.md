---
doc-audience: human
status: draft
aliases:
  verification:
    - "{persona} should be refused, and shown none of its settings"
---

# Verification: Refused, with nothing of the service shown

**Fails when:** the server answers with the service's settings, answers with
any data at all, or fails for a reason other than refusing (see
`team-refused`).

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: team-refused-no-settings
operations:
  - call:
      surface: web
      module: team
      verb: refusedSettings
    assert:
      - expr: '.data.refused == true'
        check: the server said no, with 401 or 403
      - expr: '.data.shownNothing == true'
        check: none of the service's settings came back
```
