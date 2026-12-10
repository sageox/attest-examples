Feature: Opening a terminal in the current folder

  @control @terminal-colon-folder
  Scenario: Ada opens a second terminal in a folder named notes-2026
    Given Ada is at a fresh Omarchy desktop
    And Ada has a terminal open in the folder "~/Projects/notes-2026"
    When Ada presses the Terminal key again
    Then Ada has a second terminal, in "~/Projects/notes-2026"

  @bug @terminal-colon-folder
  Scenario: Ada opens a second terminal in a folder named notes:2026
    Given Ada is at a fresh Omarchy desktop
    And Ada has a terminal open in the folder "~/Projects/notes:2026"
    When Ada presses the Terminal key again
    Then Ada has a second terminal, in "~/Projects/notes:2026"
