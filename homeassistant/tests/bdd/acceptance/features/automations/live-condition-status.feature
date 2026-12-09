Feature: Seeing which condition holds an automation back
  While editing, an owner wants to know whether each condition would let the
  automation run right now, without saving and waiting for it to fire.

  # Touted in 2026.6, "See at a glance which conditions pass".
  Scenario: While editing, an owner sees a condition stop passing the moment the switch goes off
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has switched on the "Decorative Lights"
    When Jordan creates a new automation
    And Jordan adds the condition that the "Decorative Lights" switch is on
    Then Jordan should see that the condition currently passes
    When Jordan switches off the "Decorative Lights" from the condition, without leaving the editor
    Then Jordan should see that the condition no longer passes
