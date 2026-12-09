Feature: First visit to a new Home Assistant
  Someone who opens a Home Assistant nobody has set up yet is greeted by the
  onboarding wizard, not a sign-in page or an error.

  @smoke
  Scenario: A visitor opens Home Assistant and sees the onboarding welcome
    Given Riley is visiting a Home Assistant that nobody has set up yet
    When Riley opens Home Assistant
    Then Riley should see the onboarding welcome with a way to create a smart home
