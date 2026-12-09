Feature: Setting up a new Home Assistant
  A new owner walks the whole first-run wizard and ends up in their home's
  dashboard, signed in, without touching a config file.

  Scenario: A new owner completes onboarding and lands on the Overview dashboard
    Given Morgan has just installed Home Assistant
    When Morgan opens Home Assistant
    And Morgan starts creating a smart home
    And Morgan creates an owner account named "Morgan Example"
    And Morgan keeps the suggested home location
    And Morgan keeps the suggested country
    And Morgan keeps analytics sharing turned off
    And Morgan finishes onboarding
    Then Morgan should land on the Overview dashboard, greeted as "Morgan Example"
