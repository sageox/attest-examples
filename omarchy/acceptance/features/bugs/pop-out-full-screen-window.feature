Feature: Popping a window out

  @control @pop-out-full-screen
  Scenario: Ada pops a tiled window out
    Given Ada is at a fresh Omarchy desktop
    And Ada has a terminal open
    When Ada pops the window out
    Then Ada's window is a pinned pop-out, smaller than the screen

  @bug @pop-out-full-screen
  Scenario: Ada pops a full-screen window out
    Given Ada is at a fresh Omarchy desktop
    And Ada has a terminal open
    When Ada makes the window full screen
    And Ada pops the window out
    Then Ada's window is a pinned pop-out, smaller than the screen
