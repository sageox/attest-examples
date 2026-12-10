---
doc-audience: human
status: draft
aliases:
  verification:
    - "{persona} should see \"{email}\" listed as a member on the \"Users\" page, with no invitation left pending for them"
---

# Verification: The teammate is a member, and the invitation is used

**Fails when:** Users does not list that email exactly once, lists it with
another role, or still shows a pending invitation for it.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: team-member-listed
operations:
  - call:
      surface: web
      module: team
      verb: memberListed
    body:
      email: $EMAIL
      run: $RUN_ID
      scenario: $SCENARIO_ID
    assert:
      - expr: '.data.member == true'
        check: the teammate is listed once, as a member
      - expr: '.data.pendingLeft == false'
        check: no invitation for them is still pending
```
