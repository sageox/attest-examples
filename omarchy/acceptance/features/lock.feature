Feature: Locking the screen

  Scenario: Ada locks her screen from the System menu and unlocks it
    Given Ada is at a fresh Omarchy desktop
    And Ada has the Calculator open
    When Ada locks the screen from the System menu
    And Ada unlocks the screen with her password
    Then Ada is back at her desktop
