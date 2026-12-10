Feature: Keeping an automation going when one step fails
  One step failing (a notification service that is down, a device that
  refuses a command) should not have to stop everything after it. Since
  2026.3 the editor lets an owner mark a step to continue on error, and the
  run's trace shows what failed.

  # Touted in 2026.3, "Continue on error in the automation editor".
  Scenario: A step that fails no longer stops the rest of the automation
    Given Jordan is signed in to a Home Assistant with demo devices
    And Jordan has turned on the "Office RGBW Lights"
    And Jordan has an automation named "Close the office" whose first step asks the thermostat for a temperature it cannot reach and whose next step turns off the "Office RGBW Lights"
    When Jordan lets the thermostat step continue on error
    And Jordan saves the changes
    And Jordan runs the automation
    Then Jordan should see the "Office RGBW Lights" is off
    And Jordan should see in the automation's last run that the thermostat step failed and the light step still ran
