Feature: Scripts
  A script is a routine the owner runs on demand. Scripts with fields ask
  for values each time they run.

  Scenario: An owner makes a script that asks for a message and runs it with their own words
    Given Jordan is signed in to a Home Assistant with demo devices
    When Jordan creates a new script
    And Jordan pastes a script named "Announce" that asks for a message and shows it on the "Text" display
    And Jordan saves the script
    And Jordan runs the script with the message "Dinner is ready"
    Then Jordan should see the message on the "Text" display
