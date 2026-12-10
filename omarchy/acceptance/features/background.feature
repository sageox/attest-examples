Feature: Changing the background

  Scenario: Ada switches to the next background
    Given Ada is at a fresh Omarchy desktop
    When Ada picks the next background in the background switcher
    Then Ada's desktop shows the background she picked
