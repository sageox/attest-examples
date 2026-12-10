Feature: The top bar

  Scenario: Ada hides the top bar and brings it back
    Given Ada is at a fresh Omarchy desktop
    And Ada has a terminal open
    When Ada toggles the top bar
    Then Ada's top bar is hidden
    When Ada toggles the top bar
    Then Ada sees the Omarchy bar
