Feature: Capturing the screen

  Scenario: Ada takes a screenshot of a window
    Given Ada is at a fresh Omarchy desktop
    And Ada has a terminal open
    When Ada captures the window with the screenshot key
    Then Ada finds a picture of the window in her screenshots folder
