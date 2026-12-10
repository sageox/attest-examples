---
doc-audience: human
status: draft
aliases:
  primary:
    - "{persona}, the invited teammate \"{full_name}\", opens the link in their own browser and creates their account"
---

# Business Action: Create an account from an invitation link

A browser with no account opens the copied link: the invitation page fills in
the invited email, the teammate types their name and a generated password,
Register. Riley plays the teammate: someone who reaches this Dokploy with no
account.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: team-accept-invitation
operations:
  - call:
      surface: web
      module: team
      verb: acceptInvitation
    body:
      link: $INVITATION_LINK
      fullName: $FULL_NAME
      email: $INVITED_EMAIL
    assert:
      - expr: '.data.invitedEmailShown == true'
        check: the link opened the invitation for the invited email
      - expr: '.data.registered == true'
        check: the account was created and Dokploy opened Home
```
