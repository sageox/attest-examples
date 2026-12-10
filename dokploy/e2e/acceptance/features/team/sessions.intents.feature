# UI: /dashboard/settings/sessions (Sessions)
@surface-team @P2
Feature: Sessions
  People see every browser they are signed in on and sign out the one they no
  longer trust. The owner can do the same for a teammate.

  @pending @intent-team/sessions-revoke
  Scenario: Jordan sees the other browser they are signed in on, revokes it, and that browser is signed out
    Given Jordan is signed in to a Dokploy with a demo project
    When Jordan also signs in from a second browser
    And Jordan opens "Sessions" in the first browser
    Then Jordan should see two sessions, with the first browser's marked "Current"
    When Jordan revokes the second browser's session
    And Jordan reloads the page in the second browser
    Then the second browser should land on the sign-in page
    And the first browser should still be signed in

  @pending @intent-team/sessions-owner-revokes
  Scenario: Jordan signs Casey out of Casey's browser from the Sessions page
    Given Jordan is signed in to a Dokploy with a demo project
    When Casey signs in from their own browser
    And Jordan opens "Sessions"
    Then Jordan should see Casey's session among the organization's sessions
    When Jordan revokes Casey's session
    And Casey reloads the page
    Then Casey should land on the sign-in page
