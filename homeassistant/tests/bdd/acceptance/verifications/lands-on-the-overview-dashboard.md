---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should land on the Overview dashboard, greeted as \"{owner_name}\""
---

# Verification: Lands on the Overview dashboard

After onboarding the owner is signed in and on the Overview dashboard, which
greets them by the name they entered.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: lands-on-the-overview-dashboard
operations:
  - call:
      surface: web
      module: onboarding
      verb: overview
    body:
      name: $OWNER_NAME
    assert:
      - expr: '.data.onOverview == true'
        check: the Overview dashboard is open
      - expr: '.data.greetedByName == true'
        check: the dashboard greets the new owner by name
```
