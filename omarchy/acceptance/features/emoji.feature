Feature: The emoji picker

  Scenario: Ada adds a rocket to her note from the emoji picker
    Given Ada is at a fresh Omarchy desktop
    And Ada has the note "Documents/launch.md" open in Write
    And Ada has written "# Launch day " in the note
    When Ada inserts the "rocket" emoji from the emoji picker
    Then Ada's note "Documents/launch.md" says "# Launch day 🚀"
