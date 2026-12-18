Feature: Keeping the Quake console wide

  @control @quake-console-ratio
  Scenario: Ada reopens the Quake console with the default window layout
    Given Ada is at a fresh Omarchy desktop
    And Ada has Files open
    And Ada has opened and hidden the Quake console with Files in it
    When Ada reopens the Quake console
    Then Ada's Quake console is twice as wide as it is tall

  @bug @quake-console-ratio
  Scenario: Ada reopens the Quake console with square windows enabled
    Given Ada is at a fresh Omarchy desktop
    And Ada has Files open
    And Ada has opened and hidden the Quake console with Files in it
    When Ada turns on the square single-window layout
    And Ada reopens the Quake console
    Then Ada's Quake console is twice as wide as it is tall
