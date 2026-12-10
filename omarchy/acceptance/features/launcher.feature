Feature: Starting apps

  Scenario: Ada starts the Calculator from the app launcher
    Given Ada is at a fresh Omarchy desktop
    When Ada starts "Calculator" from the app launcher
    Then Ada has the "Calculator" window in front
