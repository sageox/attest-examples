---
doc-audience: human
status: draft
aliases:
  verification:
    - "{persona} should see the invitation for \"{email}\" pending on the \"Users\" page"
---

# Verification: The invitation is pending

**Fails when:** Users lists no invitation for that email, or none of them is
pending.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: team-invitation-pending
operations:
  - call:
      surface: web
      module: team
      verb: invitationPending
    body:
      email: $EMAIL
      run: $RUN_ID
      scenario: $SCENARIO_ID
    assert:
      - expr: '.data.pending == true'
        check: the invitation waits on Users
```
