Feature: Talking to Assist
  Assist understands plain requests about the home with Home Assistant's own
  local agent: no cloud account, no language model.

  Scenario: An owner asks Assist in plain words to switch a light off and on again
    Given Jordan is signed in to a Home Assistant with demo devices
    When Jordan types "turn off the bed light" to Assist
    Then Assist should answer Jordan "Turned off the light"
    And Jordan should see the "Bed Light" light off
    When Jordan types "turn on the bed light" to Assist
    Then Assist should answer Jordan "Turned on the light"
    And Jordan should see the "Bed Light" light on
