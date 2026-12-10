# UI: /register (Setup the server)
@surface-onboarding @P1
Feature: First run
  The person who installs Dokploy opens it in a browser and creates the first
  admin, who owns the server. Once that owner exists, nobody else can create an
  account without an invitation.

  # @intent-onboarding/first-visit-offers-setup is executable in e2e/acceptance/features/onboarding/first-run.feature
  # @intent-onboarding/create-first-admin is executable in e2e/acceptance/features/onboarding/first-run.feature
  # @intent-onboarding/setup-closes-after-first-admin is executable in e2e/acceptance/features/onboarding/first-run.feature

  @pending @intent-onboarding/dashboard-before-setup
  Scenario: Riley opens a dashboard address on a Dokploy nobody has set up and is sent to the setup, seeing no part of the dashboard
    Given Riley is visiting a Dokploy that nobody has set up yet
    When Riley opens "Projects"
    Then Riley should be offered to set up the server
    And Riley should not have seen any part of the dashboard

  @pending @intent-onboarding/owner-account-holds
  Scenario: Morgan's new owner account survives a reload and a sign-out, and Users lists Morgan as the owner
    Given Morgan has just installed Dokploy
    When Morgan creates the first admin account named "Morgan" "Example"
    And Morgan reloads the page
    Then Morgan should still be signed in as "Morgan Example"
    And Morgan should be listed as the owner on the "Users" page
    When Morgan signs out
    And Morgan signs in with the email and password from setup
    Then Morgan should land on Home, signed in as "Morgan Example"

  @pending @intent-onboarding/setup-password-rules
  Scenario Outline: Morgan's setup is held back when <problem>, and the server stays unclaimed
    Given Morgan has just installed Dokploy
    When Morgan opens Dokploy for the first time
    And Morgan tries to set up the server with the password "<password>", confirmed as "<confirmation>"
    Then Morgan should be told <message>
    When Morgan reloads the page
    Then Morgan should be offered to set up the server

    Examples:
      | problem                         | password         | confirmation     | message                                                                                                       |
      | the password is weak            | password1        | password1        | the password needs 8 or more characters with an uppercase letter, a lowercase letter, a number and a symbol |
      | the confirmation does not match | Harbor-Lights-42 | Harbor-Lights-24 | "Passwords do not match"                                                                                      |

  @pending @intent-onboarding/setup-refused-at-server
  Scenario: Riley's sign-up, sent straight to the server of Morgan's new Dokploy, is refused and no second account exists
    Given Morgan has just installed Dokploy
    When Morgan creates the first admin account named "Morgan" "Example"
    And Riley sends a sign-up for "riley@example.test" straight to that Dokploy's server, without an invitation
    Then Riley should be refused with "Admin is already created"
    And "riley@example.test" should not be able to sign in
    And Morgan should be the only user on the "Users" page
