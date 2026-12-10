# UI: /register (Setup the server), /dashboard/home (getting-started guide)
@surface-onboarding @P1
Feature: First run
  A new owner reaches a freshly installed Dokploy, creates the first admin
  account, and is shown how to ship a first app. Once that account exists,
  nobody else who reaches the address can create another.

  @intent-onboarding/first-visit-offers-setup
  Scenario: Riley reaches a Dokploy nobody has set up and is offered to set up the server
    Given Riley is visiting a Dokploy that nobody has set up yet
    When Riley opens Dokploy for the first time
    Then Riley should be offered to set up the server

  @intent-onboarding/create-first-admin
  Scenario: Morgan creates the first admin and lands on the getting-started guide
    Given Morgan has just installed Dokploy
    When Morgan creates the first admin account named "Morgan" "Example"
    Then Morgan should land on the getting-started guide

  @intent-onboarding/setup-closes-after-first-admin
  Scenario: Once Morgan has set up Dokploy, a stranger is sent to sign in instead of the setup
    Given Morgan has just installed Dokploy
    When Morgan creates the first admin account named "Morgan" "Example"
    And Riley opens the setup page of that Dokploy
    Then Riley should be sent to sign in instead of being offered the setup
