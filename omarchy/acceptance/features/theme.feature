Feature: Changing how Omarchy looks

  Scenario: Ada switches to Catppuccin from the Omarchy menu
    Given Ada is at a fresh Omarchy desktop
    When Ada picks the "Catppuccin" theme from the Omarchy menu
    Then Ada's desktop uses the "Catppuccin" theme
