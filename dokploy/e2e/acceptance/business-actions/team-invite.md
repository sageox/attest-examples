---
doc-audience: human
status: draft
aliases:
  primary:
    - "{persona} invites \"{email}\" as a member with an invitation link"
---

# Business Action: Invite a teammate with an invitation link

Users → Add Invitation: Invite Method "Invitation Link" and Role "Member"
(checked, not assumed), the email, Create. The email gets a suffix unique to
the run and scenario. The invited email and Jordan's organization are handed
to the teammate's steps.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: team-invite
operations:
  - call:
      surface: web
      module: team
      verb: invite
    body:
      email: $EMAIL
      run: $RUN_ID
      scenario: $SCENARIO_ID
    assert:
      - expr: '.data.invited == true'
        check: Dokploy created the invitation
    exports:
      INVITED_EMAIL: .data.email
      INVITING_ORGANIZATION_ID: .data.organizationId
```
