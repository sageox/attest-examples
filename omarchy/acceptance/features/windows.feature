Feature: Arranging windows

  Scenario: Ada swaps Files and Write side by side
    Given Ada is at a fresh Omarchy desktop
    And Ada has Files and Write side by side
    When Ada swaps the focused window to the left
    Then Ada's focused window is on the left
