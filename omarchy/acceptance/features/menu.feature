Feature: The Omarchy menu

  Scenario: Ada moves the bar to the bottom from the Omarchy menu
    Given Ada is at a fresh Omarchy desktop
    And Ada has the Calculator open
    When Ada moves the bar to the bottom from the Omarchy menu
    Then Ada's bar is at the bottom of the screen
