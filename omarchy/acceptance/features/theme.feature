Feature: Changing how Omarchy looks

  Scenario Outline: Ada switches to <theme> from the Omarchy menu
    Given Ada is at a fresh Omarchy desktop
    And Ada has the Calculator open
    When Ada picks the "<theme>" theme from the Omarchy menu
    Then Ada's desktop uses the "<theme>" theme

    Examples:
      | theme            |
      | Catppuccin       |
      | Catppuccin Latte |
      | Gruvbox          |
      | Nord             |
