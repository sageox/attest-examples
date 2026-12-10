# UI: / (Sign in)
@surface-onboarding @P1
Feature: Sign in and sign out
  People with an account get back into Dokploy with their email and password,
  stay in while they work, and are really out once they sign out.

  @pending @intent-onboarding/sign-in
  Scenario: Jordan signs in with an email and password and lands on Home with the demo app's latest deployment
    Given Jordan is signed in to a Dokploy with a demo project
    When Jordan signs out
    And Jordan signs in with their email and password
    Then Jordan should land on Home
    And Jordan should see the latest deployment of "probe" among the recent deployments on Home

  @pending @intent-onboarding/wrong-password
  Scenario: Jordan types a wrong password, is refused, and stays on the sign-in page
    Given Jordan is signed in to a Dokploy with a demo project
    When Jordan signs out
    And Jordan tries to sign in with their email and the password "Not-The-Password-1"
    Then Jordan should be refused and stay on the sign-in page
    When Jordan opens "Projects"
    Then Jordan should be kept out of "Projects"

  @pending @restart @intent-onboarding/stays-signed-in
  Scenario: Jordan stays signed in after a reload and after Dokploy restarts
    Given Jordan is signed in to a Dokploy with a demo project
    When Jordan opens "Projects"
    And Jordan reloads the page
    Then Jordan should see "Demo" on the "Projects" page
    When Dokploy restarts
    And Jordan reloads the page
    Then Jordan should see "Demo" on the "Projects" page, without being asked to sign in

  @pending @intent-onboarding/sign-out
  Scenario: Jordan signs out from the account menu and a saved dashboard link no longer gets back in
    Given Jordan is signed in to a Dokploy with a demo project
    When Jordan opens "Projects"
    And Jordan signs out
    Then Jordan should land on the sign-in page
    When Jordan opens "Projects"
    Then Jordan should be kept out of "Projects"
