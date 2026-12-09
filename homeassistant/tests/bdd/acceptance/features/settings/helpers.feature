Feature: Helpers
  Helpers add building blocks without a device or YAML, such as a "guest mode"
  switch that automations and dashboards can rely on.

  Scenario: An owner creates a guest-mode switch, turns it on, and it stays on
    Given Jordan is signed in to a Home Assistant with demo devices
    When Jordan creates a toggle helper named "Guest mode"
    And Jordan turns the new toggle on
    Then Jordan should find the toggle listed among the helpers, still on after a reload
