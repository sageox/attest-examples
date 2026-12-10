# UI: /dashboard/settings/users (Invitations), /invitation?token=<token> (Accept an invitation)
@surface-team @P1
Feature: Invitations
  An owner invites a teammate by copying a link, with no email server needed.
  The link makes one account, for the invited email only, and only once.

  # Riley, who reaches this Dokploy with no account, plays the invited teammate.
  @intent-team/accept-new-account
  Scenario: Jordan invites a teammate by link, and they create their account and land in Jordan's organization as a member
    Given Jordan is signed in to a Dokploy with a demo project
    When Jordan invites "avery@example.test" as a member with an invitation link
    And Jordan copies the invitation link
    Then Jordan should see the invitation for "avery@example.test" pending on the "Users" page
    When Riley, the invited teammate "Avery Example", opens the link in their own browser and creates their account
    Then Riley should land on Home in Jordan's organization
    And Jordan should see "avery@example.test" listed as a member on the "Users" page, with no invitation left pending for them
