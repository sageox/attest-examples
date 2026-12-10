# UI: /invitation?token=<token> (Accept an invitation)
@surface-team @P1
Feature: Invitations
  An owner invites a teammate by copying a link, with no email server needed.
  The link makes one account, for the invited email only, and only once.

  @pending @intent-team/invite-wrong-email
  Scenario: Jordan's invitation link cannot create an account for any email but the invited one
    Given Jordan is signed in to a Dokploy with a demo project
    When Jordan invites "avery@example.test" as a member with an invitation link
    And Jordan copies the invitation link
    And someone uses the link to create an account for "not-avery@example.test"
    Then they should be refused
    And "not-avery@example.test" should not be able to sign in
    And the invitation for "avery@example.test" should still be pending on the "Users" page

  @pending @intent-team/invite-link-spent
  Scenario Outline: Jordan's invitation link, once <outcome>, cannot create another account
    Given Jordan is signed in to a Dokploy with a demo project
    When Jordan invites "avery@example.test" as a member with an invitation link
    And Jordan copies the invitation link
    And <what happened>
    And someone opens the copied invitation link in a new browser
    Then they should be sent to the sign-in page, with no way to create an account
    And the "Users" page should show <members>

    Examples:
      | outcome   | what happened                                                 | members                                      |
      | used      | the invited teammate "Avery Example" has used it to join      | "avery@example.test" as the only new member  |
      | cancelled | Jordan has cancelled the invitation on the "Users" page       | no new member and no pending invitation      |

  @pending @intent-team/invite-existing-account
  Scenario: Casey, who already has an account, is told to sign in, accepts Jordan's invitation to a second organization, and can switch to it
    Given Jordan is signed in to a Dokploy with a demo project
    When Jordan creates an organization named "Agency"
    And Jordan invites Casey to "Agency" as a member and copies the invitation link
    And Casey opens the invitation link in their own browser
    Then Casey should be told they already have an account and should sign in to accept
    When Casey signs in and accepts the pending invitation to "Agency"
    Then Casey should be able to switch to "Agency" in the organization switcher
    And Casey should still find Jordan's first organization in the switcher
