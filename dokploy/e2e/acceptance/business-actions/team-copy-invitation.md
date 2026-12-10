---
doc-audience: human
status: draft
aliases:
  primary:
    - "{persona} copies the invitation link"
---

# Business Action: Copy the invitation link

Users → Invitations, the invitation's "..." menu, Copy Invitation. What the
copy put on the clipboard is the link; it travels to the teammate's browser as
a secret, since it lets anyone holding it create an account.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: team-copy-invitation
operations:
  - call:
      surface: web
      module: team
      verb: copyInvitation
    assert:
      - expr: '.data.copied == true'
        check: an invitation link was copied
    exports:
      INVITATION_LINK:
        private: invitationLink
```
