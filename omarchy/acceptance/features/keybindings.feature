Feature: The keybindings help

  Scenario: Ada closes a window from the keybindings help
    Given Ada is at a fresh Omarchy desktop
    And Ada has a terminal open
    When Ada runs "Close window" from the keybindings help
    Then Ada has no window left
