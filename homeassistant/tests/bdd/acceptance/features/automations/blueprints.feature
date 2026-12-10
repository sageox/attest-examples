Feature: Starting from a blueprint
  Blueprints let an owner fill in a form instead of building an automation.
  When the form is no longer enough, "Take control" turns it into ordinary
  steps the owner can edit, and those steps must keep the choices made.

  # Cross-step flow (home-assistant/frontend#53994).
  Scenario: An owner sets up the motion light blueprint, then takes control of it
    Given Jordan is signed in to a Home Assistant with demo devices
    When Jordan creates an automation from the "Motion-activated Light" blueprint
    And Jordan has it watch the "Movement Backyard" motion sensor and light the "Entrance Color + White Lights"
    And Jordan saves the automation as "Backyard motion light"
    Then Jordan should see the saved automation in the automation list
    When Jordan opens the automation
    And Jordan takes control of the automation and saves it
    Then Jordan should see, after reopening it, that the automation turns on the "Entrance Color + White Lights" when the "Movement Backyard" detects motion
