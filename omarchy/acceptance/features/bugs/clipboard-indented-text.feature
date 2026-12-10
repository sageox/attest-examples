Feature: Pasting from the clipboard manager

  @control @clipboard-indented-text
  Scenario: Ada pastes an indented English word from the clipboard manager
    Given Ada is at a fresh Omarchy desktop
    And Ada has one tiled terminal open
    And Ada has copied the text "  Hello"
    When Ada pastes "  Hello" from the clipboard manager
    Then Ada's clipboard holds the text "  Hello"

  @bug @clipboard-indented-text
  Scenario: Ada pastes an indented Russian word from the clipboard manager
    Given Ada is at a fresh Omarchy desktop
    And Ada has one tiled terminal open
    And Ada has copied the text "  Привет"
    When Ada pastes "  Привет" from the clipboard manager
    Then Ada's clipboard holds the text "  Привет"
