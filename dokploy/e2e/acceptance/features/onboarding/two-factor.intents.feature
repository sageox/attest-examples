# UI: /dashboard/settings/profile (Profile: two-factor authentication)
@surface-onboarding @P1
Feature: Two-factor authentication
  Owners protect the account that controls their servers with a code from an
  authenticator app, and keep a way back in if they lose the phone.

  @pending @intent-onboarding/two-factor-sign-in
  Scenario: Jordan turns on two-factor, the next sign-in needs a code, and turning it off goes back to the password alone
    Given Jordan is signed in to a Dokploy with a demo project
    When Jordan opens "Profile"
    And Jordan turns on two-factor authentication, confirming with their password and a code from the authenticator app
    And Jordan signs out
    And Jordan signs in with their email and password
    Then Jordan should be asked for a 2FA code before reaching Home
    When Jordan enters a 2FA code that is not the current one
    Then Jordan should be refused and stay on the sign-in page
    When Jordan enters the current code from the authenticator app
    Then Jordan should land on Home
    When Jordan turns off two-factor authentication with their password
    And Jordan signs out
    And Jordan signs in with their email and password
    Then Jordan should land on Home without being asked for a 2FA code

  @pending @intent-onboarding/two-factor-backup-code
  Scenario: Jordan, without the authenticator, gets in once with a saved backup code that then stops working
    Given Jordan is signed in to a Dokploy with a demo project
    When Jordan opens "Profile"
    And Jordan turns on two-factor authentication, confirming with their password and a code from the authenticator app
    And Jordan downloads the backup codes Dokploy shows
    And Jordan signs out
    And Jordan signs in with their email, their password and one of the downloaded backup codes
    Then Jordan should land on Home
    When Jordan signs out
    And Jordan tries to sign in again with the same backup code
    Then Jordan should be refused and stay on the sign-in page

  @pending @restart @intent-onboarding/two-factor-after-restart
  Scenario: Jordan's authenticator codes still get them in after Dokploy restarts
    Given Jordan is signed in to a Dokploy with a demo project
    When Jordan opens "Profile"
    And Jordan turns on two-factor authentication, confirming with their password and a code from the authenticator app
    And Dokploy restarts
    And Jordan signs out
    And Jordan signs in with their email and password
    And Jordan enters the current code from the authenticator app
    Then Jordan should land on Home
