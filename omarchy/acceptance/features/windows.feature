Feature: Arranging windows

  Scenario: Ada swaps two terminals side by side
    Given Ada is at a fresh Omarchy desktop
    And Ada has two terminals side by side
    When Ada swaps the focused window to the left
    Then Ada's focused window is on the left

  Scenario: Ada takes a window to workspace 2
    Given Ada is at a fresh Omarchy desktop
    And Ada has a terminal open
    When Ada moves the window to workspace 2
    Then Ada is on workspace 2 with 1 window
    When Ada switches to workspace 1
    Then Ada is on workspace 1 with 0 windows

  Scenario: Ada makes a window full screen and back
    Given Ada is at a fresh Omarchy desktop
    And Ada has a terminal open
    When Ada makes the window full screen
    Then Ada's window fills the whole screen
    When Ada leaves full screen
    Then Ada's window is back in its tile below the bar
