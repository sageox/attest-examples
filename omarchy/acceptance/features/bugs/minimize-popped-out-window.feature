Feature: Minimizing a window to the dock

  @control @minimize-popped-out
  Scenario: Ada minimizes a tiled window to the dock
    Given Ada is at a fresh Omarchy desktop
    And Ada has one tiled terminal open
    When Ada minimizes the window to the dock
    Then Ada's window is in the dock

  @bug @minimize-popped-out
  Scenario: Ada minimizes a popped-out window to the dock
    Given Ada is at a fresh Omarchy desktop
    And Ada has one tiled terminal open
    And Ada has popped the window out
    When Ada minimizes the window to the dock
    Then Ada's window is in the dock
