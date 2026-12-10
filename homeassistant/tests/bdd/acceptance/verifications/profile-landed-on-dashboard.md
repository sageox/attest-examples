---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should land on the dashboard \"{dashboard}\""
---

# Verification: Lands on that dashboard

Home Assistant opened on the dashboard the person picked.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: profile-landed-on-dashboard
operations:
  - call:
      surface: web
      module: profile
      verb: landedOn
    assert:
      - expr: '.data.onDashboard == true'
        check: Home Assistant opened on the chosen dashboard
```
