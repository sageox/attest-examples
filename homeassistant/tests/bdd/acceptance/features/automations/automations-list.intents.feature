# UI: /config/automation/dashboard (Settings > Automations & scenes > Automations)
@surface-automations-list @P1
Feature: Automations list
  This is the list of everything my home does on its own. I want to find the
  right automation quickly, turn one off and know it stays off, and try one
  out without waiting for its trigger.

  @intent-automations-list/organize
  Scenario: Jordan keeps automations organized and finds them by category, label or room
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has automations named "Porch light at sunset", "Bedtime lights" and "Garage reminder"
    When Jordan puts the automations "Porch light at sunset" and "Bedtime lights" in a category named "Lights/Evening"
    And Jordan gives the automation "Bedtime lights" the label "Kids"
    And Jordan puts the automation "Garage reminder" in the room "Garage"
    And Jordan groups the automation list by category
    Then Jordan should see the automations "Porch light at sunset" and "Bedtime lights" under "Lights/Evening" in the automation list
    When Jordan filters the automation list by the label "Kids"
    Then Jordan should see only the automation "Bedtime lights" in the filtered automation list
    When Jordan clears the filters and filters the automation list by the room "Garage"
    Then Jordan should see only the automation "Garage reminder" in the filtered automation list

  # A restart puts the demo valve back to closed; what proves the automation
  # stayed off is that pressing the button afterwards does not open it.
  @restart @intent-automations-list/enable-disable
  Scenario: Jordan turns an automation off and it stays off
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has closed the "Orchard"
    And Jordan has an automation named "Button chime" that opens the "Orchard" when the "Push" button is pressed
    When Jordan turns off the automation in the automation list
    And Jordan presses the "Push" button
    Then the "Orchard" should be closed in Home Assistant
    When Home Assistant restarts
    And Jordan presses the "Push" button
    Then Jordan should see the automation still turned off in the automation list after the restart
    And the "Orchard" should be closed in Home Assistant
    When Jordan turns on the automation in the automation list
    And Jordan presses the "Push" button
    Then the "Orchard" should be open in Home Assistant
    # Left off: it answers the shared "Push" button, which other scenarios press.
    When Jordan turns off the automation in the automation list

  @intent-automations-list/run-now
  Scenario: Jordan runs an automation now to test it
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has closed the "Orchard"
    And Jordan has an automation named "Evening watering" that opens the "Orchard" at sunset
    When Jordan runs the automation from the automation list
    Then the "Orchard" should be open in Home Assistant
    And Jordan should see in the automation list that the automation has just run
